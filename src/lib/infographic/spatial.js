// @ts-check
/**
 * An infographic's Spatial view: the same infographic stood up as a scene of the scene layer and drawn by the scene layer's
 * own runtime, in the infographic's own figure beside its Flat view, held to the scene layer's own checks. One infographic, both views, one clock: the
 * scene plays the same time on the same clock values as the Flat view (engine.js timeOf): its flows, steps, captions, chapters, lights and trace
 * choice, less what only a flat drawing can show (its opening's tweens, which bring 2D parts in). How it stands is data (the layer settings, spatial): each
 * card as the object its diagram's own scene map names (src/content/workbench-learning-scenes, the Learning Studio's Spatial view reads the same), a
 * frame as a plate on the ground, a note as a sign printed with its words, a link label as the link's words, the backdrop and a bound face's artwork
 * where the profile stands them; positions are the flat layout's, unit canvas units to a world unit. The scene is built when it is asked for and never
 * written.
 *
 * An infographic with a world (X.ig.world) stands the run of a model in its Spatial view (the SRE spatial simulation product specification,
 * designs/simulation-layer/SRE-Spatial-Simulation-Product-Specification.md): its populations, piles and flows, its status reads (polls) and its
 * attempts go into the scene as they are, every
 * label and object filled with the run's words, and the things they stand in place of (each population's stands, and the run's for its items), with
 * what stands on them, are not stood, so no one object stands for many. Its time is then the run's (the page sets its length from the model resolved
 * at the situation), so the traces, their captions, chapters, shots and choices stay the Flat view's.
 *
 *   import { sceneOf, objectsOf } from './spatial.js';
 *   sceneOf(L, X, time, catalog, artwork, words)   the scene an expanded infographic stands as (L.read and L.exists read the scene maps); words are
 *                                                  the run's (a workspace's simulation words), over the world's own
 *   objectsOf(scene)                               the object types a scene stands, its world's members' among them
 */
import { tokenAt } from './draw.js';

/**
 * The object types a scene stands, once each: its things', then its world's members' (each population's and what it holds, each pile's, its status
 * reads' and its attempts'). A scene whose things are stood again after sceneOf (the infographic layer's design re-stands some) names its objects by
 * this, so its world's members keep theirs. @param {any} scene
 */
export function objectsOf(scene) {
  return [...new Set([...scene.things.map((/** @type {any} */ t) => t.object),
    ...(scene.populations ?? []).flatMap((/** @type {any} */ x) => [x.object, ...(x.holds ? [x.holds.object] : [])]), ...(scene.piles ?? []).map((/** @type {any} */ x) => x.object),
    ...(scene.polls ? [scene.polls.pile.object] : []), ...(scene.attempts ? [scene.attempts.lane.object] : [])])];
}


/**
 * The scene an expanded infographic stands as, under the scene layer's contract; catalog is the scene layer's object types (how wide a panel's face
 * is) and artwork the assets it can show. Art it cannot show yet is left out and named (scene.flatOnly), so its page says so.
 * @param {any} L @param {any} X @param {any} time @param {Record<string, any>} catalog @param {Record<string, any>} artwork
 */
export function sceneOf(L, X, time, catalog, artwork, words = {}) {
  const P = L.layer.spatial, unit = P.unit, shift = 0, world = X.ig.world;
  // A world's words fill its labels and objects ({units}): the run's over the world's own.
  const said = { ...(world?.words ?? {}), ...words }, fillWords = (/** @type {string} */ s) => String(s).replace(/\{([a-z0-9-]+)\}/g, (m, k) => (Object.hasOwn(said, k) ? said[k] : m));
  // The things a world's members stand in place of, and whatever stands on one of them, are not stood.
  const replaced = new Set([...(world?.model.stands ?? []), ...(world?.populations ?? []).flatMap((/** @type {any} */ p) => [...(p.stands ?? []), ...(p.holds?.stands ?? [])])]), byId = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  const isReplaced = (/** @type {any} */ t) => { for (let x = t, seen = 0; x && seen < 64; x = byId.get(x.spatial?.on), seen++) if (replaced.has(x.id)) return true; return false; };
  // Each card stands as the object its own diagram's scene map names: the infographic's diagram, or, on a sheet, the diagram its panel reads.
  /** @type {Map<string, Record<string, string>>} */
  const maps = new Map();
  const mapOf = (/** @type {string} */ diagram) => {
    if (!maps.has(diagram)) { const f = `${P.objects}/${diagram}.json`; maps.set(diagram, L.exists(f) ? L.read(f).objects : {}); }
    return /** @type {Record<string, string>} */ (maps.get(diagram));
  };
  const objectOf = (/** @type {any} */ t) => t.spatial?.object ??
    (t.from ? (t.from.diagram ? mapOf(t.from.diagram)[t.from.id] : undefined) : X.spec ? mapOf(X.spec.id)[t.id] : undefined) ?? P.fallback;
  // A sign's face, printed in the palette names its theme gives (data/layer.json themes: a dark ground with light words, or the other way about).
  const ink = L.layer.themes.list.find((/** @type {any} */ x) => x.id === (X.look.theme ?? 'dark')).spatial.note;
  const printed = (/** @type {string} */ words) => ({ ground: ink.ground, lines: [{ text: words, height: 0.6, color: ink.ink }] });
  const at = (/** @type {number[]} */ b) => [Number(((b[0] + b[2] / 2 - X.W / 2) / unit).toFixed(3)), 0, Number(((b[1] + b[3] / 2 - X.H / 2) / unit).toFixed(3))];
  const roles = new Map(X.things.map((/** @type {any} */ t) => [t.id, t.role]));
  // A part off the picked trace dims, as on the Flat drawing: playing every trace at once (a sheet), a part on none stands dimmed; one trace at a time,
  // a part names the traces it lies on and dims while another plays.
  // With one trace there is no choice to make: a part off it stands dimmed. A world plays its run, not a trace: its scene declares no choice (the
  // traces stay the Flat view's), so none of its parts names one or dims for one.
  const choice = time.scene.choices[0]?.options.length > 1 ? time.scene.choices[0].id : undefined, only = X.flows.length === 1 ? X.flows[0].id : undefined;
  const offTrace = (/** @type {any} */ t) => (!t.on || world ? {} : X.together ? (t.on.length ? {} : { dim: X.look.dim })
    : choice ? { dim: X.look.dim, trace: { choice, options: t.on } } : only && !t.on.includes(only) ? { dim: X.look.dim } : {});
  // What a card says of its thing besides its kind and links: the group it stands in, its note and the traces it lies on, in the Learning Studio's words.
  const S = L.words.spatial, things2 = new Map(X.things.map((/** @type {any} */ t) => [t.id, t]));
  const groupOf = (/** @type {string} */ id) => X.spec?.groups.find((/** @type {any} */ g) => g.nodes.includes(id));
  const factsOf = (/** @type {any} */ t) => {
    const g = groupOf(t.id), notes = (X.notes.get(t.id) ?? []).map((/** @type {string} */ n) => things2.get(n)?.label).filter(Boolean), on = X.flows.filter((/** @type {any} */ f) => t.on?.includes(f.id));
    const faceFacts = Object.entries(t.spatial?.factFaces ?? {}).map(([face, label]) => {
      const words = t.faces?.[face];
      return { label, text: Array.isArray(words) ? words.join(' ') : words };
    });
    const facts = [...faceFacts, ...(g ? [{ label: S.inside, text: [g.label, g.detail].filter(Boolean).join(' ') }] : []), ...(notes.length ? [{ label: S.note, text: notes.join(' ') }] : []),
      ...(X.flows.length > 1 && on.length ? [{ label: S.onFlows, text: on.map((/** @type {any} */ f) => f.label).join(', ') }] : [])];
    return facts.length ? { facts } : {};
  };
  /** @type {any[]} */
  const things = [{ id: 'floor', object: P.floor, at: [0, 0, 0], ground: true }];
  for (const t of X.things) {
    if (t.role === 'canvas' || t.role === 'header' || t.role === 'label' || isReplaced(t)) continue;
    const words = t.label ?? t.lines?.join(' ');
    if (t.role === 'group') things.push({ id: t.id, object: P.frame, at: at(t.box), scale: [Number((t.box[2] / unit).toFixed(3)), 1, Number((t.box[3] / unit).toFixed(3))], ground: true, ...(words ? { label: words } : {}) });
    else if (t.role === 'note') things.push({ id: t.id, object: P.note, at: at(t.box), ...(words ? { faces: { [P.noteFace]: printed(words) } } : {}), ...offTrace(t) });
    else things.push({ id: t.id, object: objectOf(t), at: t.spatial?.at ?? at(t.box),
      ...(t.spatial?.on ? { on: t.spatial.on } : {}), ...(t.spatial?.facing !== undefined ? { facing: t.spatial.facing } : {}),
      ...(words ? { label: words } : {}), ...offTrace(t), ...(t.role === 'node' ? factsOf(t) : {}) });
  }
  // Every situation element reads in the world itself: a sign over its object, or where the members that stand in its place are, printing its name and
  // the words of the face its plaque names (its value, as the workspace that places it says it). A sign is never picked: its element is.
  for (const t of X.things) {
    const pl = t.spatial?.plaque;
    if (!pl) continue;
    const said = t.faces?.[pl.face], value = Array.isArray(said) ? said.join(' ') : said, name = t.label ?? t.lines?.join(' ');
    const lines = [...(name ? [{ text: name, height: 0.36, color: ink.ink }] : []), ...(value ? [{ text: value, height: 0.44, color: ink.ink }] : [])];
    if (!lines.length) continue;
    const s = pl.scale ?? 1;
    things.push({ id: `${t.id}-plaque`, object: P.note, at: pl.at, scale: [s, s, s], ...(pl.facing !== undefined ? { facing: pl.facing } : {}), ground: true, faces: { [P.noteFace]: { ground: ink.ground, lines } } });
  }
  const kept = new Set(things.map((t) => t.id));
  const labelOf = (/** @type {string} */ lid) => X.things.find((/** @type {any} */ t) => t.id === X.labels.get(lid))?.label;
  // A link a piece of code carries out (a Reveal flow's marked edge) is drawn in the focus style.
  const links = X.links.filter((/** @type {any} */ l) => kept.has(l.from) && kept.has(l.to)).map((/** @type {any} */ l) => ({ id: l.id, from: l.from, to: l.to, ...(labelOf(l.id) ? { label: labelOf(l.id) } : {}), ...(l.marks?.includes('focus') ? { mark: 'focus' } : {}) }));
  const traceAt = (/** @type {number} */ s) => time.options.find((/** @type {any} */ o) => s >= o.from && s < o.to)?.label ?? X.title;
  const typeOf = (/** @type {string} */ id) => things.find((t) => t.id === id)?.object;
  /** @type {any[]} */
  const tracks = [];
  // A world plays its run: the traces' tracks are the Flat view's.
  for (const x of world ? [] : time.scene.tracks) {
    const start = Number(Math.max(0, x.start - shift).toFixed(4));
    // Words printed on a note stand printed on its sign (a sheet's panel says its steps there), a caption still where they are said.
    if (x.print !== undefined) {
      // A sign says the step in brief, its ends; the whole step is the Flat panel's caption.
      if (kept.has(x.print) && roles.get(x.print) === 'note') tracks.push({ print: x.print, face: P.noteFace, start, show: printed(x.brief ?? x.show), ...(x.said ? { said: true } : {}) });
      continue;
    }
    if (x.fade !== undefined || x.move !== undefined || x.go !== undefined) continue;
    if (x.flow) tracks.push({ flow: x.flow.filter((/** @type {string} */ id) => links.some((l) => l.id === id)), start, seconds: x.seconds });
    else if (x.say !== undefined) tracks.push({ say: x.say, by: traceAt(x.start), start, seconds: x.seconds });
    else if (x.act !== undefined && kept.has(x.act)) tracks.push({ act: x.act, action: x.action, start, repeat: x.repeat });
    else if (x.shot !== undefined) { const frame = x.shot.filter((/** @type {string} */ id) => kept.has(id)); if (frame.length) tracks.push({ shot: frame, view: P.view, start, ...(x.seconds ? { seconds: x.seconds } : {}), ...(x.zoom ? { zoom: x.zoom } : {}), ...(x.glide !== undefined ? { glide: x.glide } : {}), ...(x.fixed ? { fixed: true } : {}) }); }
  }
  // The artwork: the backdrop on a panel far behind; a face the profile names (the seal) on a panel by its thing, shown as each flow arrives there.
  const flatOnly = new Set(), shows = (/** @type {string} */ asset) => (Object.hasOwn(artwork, asset) ? true : (flatOnly.add(asset), false));
  // An artwork stands width units wide on its object's face and as tall as its own proportions make it (its catalog's size, else the face's).
  const A = P.art, faceOf = (/** @type {string} */ object, /** @type {string} */ face) => catalog[object].faces.find((/** @type {any} */ x) => x.id === face);
  const scaled = (/** @type {any} */ rule, /** @type {string} */ asset) => {
    const [fw, fh] = faceOf(rule.object, rule.face).size, [aw, ah] = artwork[asset].size ?? [fw, fh], w = rule.width, h = (w * ah) / aw;
    return [Number((w / fw).toFixed(4)), Number((h / fh).toFixed(4)), 1];
  };
  // The backdrop shows as much as its look lets it (a light theme mutes a night photograph), as on the Flat canvas.
  const share = A.backdrop.share ? Number(tokenAt(X.look.tokens, A.backdrop.share)) : 1, opacity = (X.ig.backdrop?.opacity ?? 1) * share;
  if (X.ig.backdrop && shows(X.ig.backdrop.asset)) things.push({ id: 'backdrop', object: A.backdrop.object, at: A.backdrop.at, scale: scaled(A.backdrop, X.ig.backdrop.asset), ground: true, artwork: { [A.backdrop.face]: { asset: X.ig.backdrop.asset, ...(opacity < 1 ? { opacity: Number(opacity.toFixed(3)) } : {}) } } });
  for (const t of X.things) for (const [face, bound] of Object.entries(t.artwork ?? {})) {
    const rule = A.faces[face], stand = things.find((x) => x.id === t.id);
    if (!rule || !stand || !shows(/** @type {any} */ (bound).asset)) continue;
    const id = `${t.id}-${face}`, asset = /** @type {any} */ (bound).asset;
    things.push({ id, object: rule.object, at: [stand.at[0], rule.lift, Number((stand.at[2] - rule.behind).toFixed(3))], scale: scaled(rule, asset), artwork: { [rule.face]: { asset } } });
    tracks.push({ fade: id, face: rule.face, start: 0, seconds: 0.001, from: 0, to: 0, easing: 'linear' });
    for (const x of world ? [] : time.scene.tracks) if (x.flow && x.flow.some((/** @type {string} */ lid) => X.links.find((/** @type {any} */ l) => l.id === lid)?.to === t.id)) {
      tracks.push({ fade: id, face: rule.face, start: Number(Math.max(0, x.start + x.seconds - shift).toFixed(4)), seconds: rule.seconds, from: 0, to: 1, easing: 'smooth' });
    }
  }
  // A world's members, with their labels and objects in the run's words.
  const populations = (world?.populations ?? []).map((/** @type {any} */ x) => ({ ...x, label: fillWords(x.label), object: fillWords(x.object) }));
  const piles = (world?.piles ?? []).map((/** @type {any} */ x) => ({ ...x, label: fillWords(x.label), object: fillWords(x.object) }));
  // Every status read and every attempt is its own occurrence: a pip at the thing that answers it, a chip in its partner's lane.
  const polls = world?.polls ? { ...world.polls, label: fillWords(world.polls.label) } : null, attempts = world?.attempts ? { ...world.attempts, label: fillWords(world.attempts.label) } : null;
  const objects = objectsOf({ things, populations, piles, polls, attempts });
  const spans = time.scene.choices.map((/** @type {any} */ c) => ({ ...c, options: c.options.map((/** @type {any} */ o) => ({ ...o, from: Number((o.from - shift).toFixed(4)), to: Number((o.to - shift).toFixed(4)) })) }));
  return {
    $schema: '../../contracts/scene.draft.schema.json',
    id: X.scene ?? `infographic-${X.id}`,
    title: X.title,
    about: X.ig.about,
    source: { description: `${X.ig.source.description} Stood up from the infographic ${X.id} (the infographic layer).`, ...(X.ig.source.from ? { from: X.ig.source.from } : {}) },
    objects,
    things: things.filter((t) => t.object !== undefined),
    ...(links.length ? { links } : {}),
    // The page plays it: it never starts on its own, and at its end the page plays it on as the Flat view does (from the trace's start, when the
    // infographic loops), so it does not loop itself (scripts/play.js, on sl-end).
    time: { seconds: Number((time.scene.time.seconds - shift).toFixed(4)), loop: false, autoplay: false },
    tracks: tracks.filter((x) => !x.flow || x.flow.length),
    ...(!world && time.scene.chapters.length ? { chapters: time.scene.chapters.map((/** @type {any} */ c) => ({ ...c, start: Number(Math.max(0, c.start - shift).toFixed(4)) })) } : {}),
    ...(!world && spans.length && spans[0].options.length > 1 ? { choices: spans } : {}),
    ...(world ? { model: { ...world.model, words: world.model.words }, populations, piles, ...(world.flows?.length ? { flows: world.flows } : {}), ...(polls ? { polls } : {}), ...(attempts ? { attempts } : {}) } : {}),
    camera: { view: P.view, frame: world?.frame ?? things.filter((t) => !t.ground && roles.has(t.id) && roles.get(t.id) !== 'note').map((t) => t.id) },
    // Traces playing together (a sheet) have no one part executing: all of it is, so the camera holds the whole and follows no flow.
    ...(X.together ? { direction: { rules: [] } } : {}),
    flatOnly: [...flatOnly],
  };
}
