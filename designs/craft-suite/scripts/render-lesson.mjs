// Compile authored phrases, pictures and marks to an ordinary EffectCraft recipe.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DESIGN } from './suite.mjs';
import { captionsInitiallyOff } from './caption-track.mjs';
import { checked, digest, metadata, readJson } from './narration.mjs';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error('Usage: node render-lesson.mjs lesson.json new-output-directory');
const source = path.dirname(path.resolve(input));
const lesson = checked('narrated-lesson', readJson(input));
const layout = checked(
  'narrated-board',
  readJson(lesson.layout ? path.resolve(source, lesson.layout) : path.join(DESIGN, 'data/narrated-board.json')),
);
const recordFile = path.resolve(source, lesson.recording);
const record = checked('narrated-recording', readJson(recordFile));
const audio = path.resolve(path.dirname(recordFile), record.audio);
if ((await digest(audio)) !== record.sha256) throw Error('The transcript belongs to a different narration');
const fps = layout.fps;
const quantize = (time) => Math.round(time * fps) / fps;
const duration = Math.ceil(record.duration * fps) / fps;
const normalize = (text) =>
  text
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[’']/g, '')
    .match(/[\p{L}\p{N}]+/gu) || [];
const tokens = record.words.flatMap((w) => normalize(w.word).map((text) => ({ text, start: w.start })));

function cueTime(cue) {
  const phrase = normalize(cue.phrase);
  const matches = tokens.filter((_, i) => phrase.length && phrase.every((w, j) => w === tokens[i + j]?.text));
  if (!matches.length || (matches.length > 1 && !cue.occurrence) || !matches[(cue.occurrence ?? 1) - 1])
    throw Error(
      'Choose an unambiguous phrase or its occurrence: ' + cue.phrase + ' (' + matches.length + ' matches)',
    );
  return quantize(matches[(cue.occurrence ?? 1) - 1].start);
}
const starts = lesson.beats.map((b, i) => {
  if ((i === 0) !== (b.cue === null)) throw Error('Only the opening beat starts without a spoken cue');
  return b.cue ? cueTime(b.cue) : 0;
});
const assets = new Map(
  Object.entries(lesson.assets).map(([id, p]) => {
    const file = path.resolve(source, p),
      info = metadata(file),
      stream = info.streams.find((s) => s.codec_type === 'video');
    if (!stream) throw Error('Artwork must have a visual stream: ' + file);
    if (info.streams.some((s) => s.codec_type === 'audio')) throw Error('Use silent artwork: ' + file);
    return [
      id,
      {
        file,
        item: path.basename(file),
        width: stream.width,
        height: stream.height,
        duration: Number(info.format.duration),
      },
    ];
  }),
);
const imports = [audio, ...new Set([...assets.values()].map((a) => a.file))];
if (new Set(imports.map((f) => path.basename(f))).size !== imports.length)
  throw Error('Imported media need distinct filenames for EffectCraft');

const steps = [];
const cmd = (command, params) => steps.push({ command, params });
const set = (layer, prop, value) => cmd('prop.set', { layer, path: prop, value });
const key = (layer, prop, time, value) =>
  cmd('prop.addKey', { layer, path: prop, time: quantize(time), timeBase: 'comp', value });
const trim = (layer, start, end) => cmd('layer.timing', { layers: [layer], in: start, out: end });
const nativeText = (name, text, x, y, font, style, size, fill, tracking = 0) =>
  cmd('layer.newText', { name, text, position: [x, y], font, style, size, fill, tracking, justify: 'left' });
const graphic = layout.art;
const [cx, cy] = graphic.center;
function place(id, name, start, end, position, width) {
  const asset = assets.get(id);
  if (!asset) throw Error('Unknown artwork: ' + id);
  cmd('layer.addItem', { item: asset.item, index: 1, position, time: start, in: start, out: end });
  cmd('layer.rename', { name });
  const scale = (width / asset.width) * 100;
  set(name, 'transform/scale', [scale, scale]);
  return scale;
}
function revealLine(name, points, color, width, start, end, draw) {
  cmd('layer.newShape', { name, kind: 'none', position: [0, 0] });
  cmd('shape.newPath', {
    layer: name,
    name,
    space: 'layer',
    vertices: points,
    closed: false,
    fill: false,
    stroke: color,
    strokeWidth: width,
  });
  trim(name, start, end);
  if (draw) {
    const group = 'contents/group';
    cmd('layer.addShapeItem', { layer: name, kind: 'trim', group });
    key(name, group + '/contents/trim/end', start, 0);
    key(name, group + '/contents/trim/end', Math.min(start + draw, end), 100);
  }
}

cmd('file.import', { paths: imports });
const shots = lesson.beats.map((b, i) => {
  if (!b.push) return null;
  const art = assets.get(b.art);
  if (!art) throw Error('Unknown artwork: ' + b.art);
  const w = Math.min(graphic.width, (graphic.height * art.width) / art.height);
  const width = Math.round(w / 2) * 2,
    height = Math.round((w * art.height) / art.width / 2) * 2;
  const length = (starts[i + 1] ?? duration) - starts[i],
    name = 'Shot ' + (i + 1);
  cmd('comp.new', { name, width, height, frameRate: fps, duration: length, background: lesson.paper });
  const scale = place(
    b.art,
    'Photograph',
    0,
    length,
    [width / 2, height / 2],
    Math.max(width, (height * art.width) / art.height),
  );
  key('Photograph', 'transform/scale', 0, [scale, scale]);
  key('Photograph', 'transform/scale', length, [scale * b.push, scale * b.push]);
  return name;
});
cmd('comp.new', {
  name: lesson.title,
  width: layout.frame[0],
  height: layout.frame[1],
  frameRate: fps,
  duration,
  background: lesson.paper,
});
cmd('layer.addItem', { item: path.basename(audio), index: 1 });
const textAt = (name, text, style, color, line = 0) =>
  nativeText(
    name,
    text,
    style.position[0],
    style.position[1] + line * (style.leading ?? style.size),
    style.font,
    style.style,
    style.size,
    color,
    style.tracking,
  );
textAt('Lesson title', lesson.title.toUpperCase(), layout.title, lesson.accent);
revealLine('Top rule', layout.rule.points, lesson.accent, layout.rule.width, 0, duration);
revealLine('Elapsed lesson', layout.progress.points, lesson.accent, layout.progress.width, 0, duration, duration);
for (const [i, b] of lesson.beats.entries()) {
  const start = starts[i],
    end = starts[i + 1] ?? duration;
  if (end <= start) throw Error('Cues must follow the narration: ' + b.headline.join(' '));
  const n = i + 1 + ' · ';
  cmd('markers.set', { new: true, time: start, comment: b.headline.join(' '), chapter: b.section });
  const label = (role, text, style, col, line = 0) => {
    const name = n + role;
    textAt(name, text, style, col, line);
    trim(name, start, end);
    if (end - start > 0.6) {
      key(name, 'transform/opacity', start, role === 'Section' ? 100 : 20);
      key(name, 'transform/opacity', start + 0.3, 100);
    }
  };
  label('Section', b.section.toUpperCase(), layout.section, lesson.accent);
  b.headline.forEach((s, j) => label('Title ' + (j + 1), s, layout.headline, lesson.ink, j));
  b.note.forEach((s, j) => label('Note ' + (j + 1), s, layout.note, lesson.ink, j));
  const a = assets.get(b.art);
  if (!a) throw Error('Unknown artwork: ' + b.art);
  const width = Math.min(graphic.width, (graphic.height * a.width) / a.height),
    height = (width * a.height) / a.width;
  const xy = ([u, v]) => [cx + (u - 0.5) * width, cy + (v - 0.5) * height];
  if (shots[i])
    cmd('layer.addItem', { item: shots[i], index: 1, position: graphic.center, time: start, in: start, out: end });
  else place(b.art, n + 'Artwork', start, end, graphic.center, width);
  if (b.motion) {
    const motion = assets.get(b.motion);
    if (!motion || !motion.duration) throw Error('Motion requires a silent clip: ' + b.motion);
    place(b.motion, n + 'Motion', start, Math.min(end, start + motion.duration), graphic.center, width);
  }
  for (const [j, line] of (b.traces || []).entries()) {
    const at = start + line.delay;
    if (at >= end) throw Error('Trace falls outside ' + n + b.section);
    const points = line.points ?? lesson.paths?.[line.path];
    if (!points) throw Error('Unknown stroke path: ' + line.path);
    revealLine(n + 'Stroke ' + (j + 1), points.map(xy), line.color, line.width, at, end, line.seconds);
  }
  for (const [j, mark] of (b.stamps || []).entries()) {
    const at = quantize(start + mark.delay),
      name = n + 'Mark ' + (j + 1);
    if (at >= end) throw Error('Mark falls outside ' + n + b.section);
    place(mark.asset, name, at, end, xy(mark.at), width * mark.width);
    set(name, 'transform/rotation', mark.angle);
    key(name, 'transform/opacity', at, 0);
    key(name, 'transform/opacity', Math.min(end, at + 0.28), 100);
  }
}
const recipe = {
  $schema: '../../contracts/recipe.draft.schema.json',
  app: 'effectcraft',
  title: lesson.title,
  about: 'An illustrated lesson timed to its original narration.',
  shows: 'Speech cues time editable composition layers.',
  feeds: ['film'],
  steps,
  runs: [
    ['run', '--commands', '{steps}', '--empty', '--save-as', '{out:project}'],
    [
      '--project',
      '{out:project}',
      'render',
      '--comp',
      lesson.title,
      '--out',
      '{out:picture}',
      '--format',
      'h264',
      '--audio',
      'off',
      '--fps',
      String(fps),
      '--quality',
      'best',
      '--bitrate',
      '5000',
      '--progress',
    ],
  ],
  outputs: { project: 'Lesson.ecproj', picture: 'Picture.mp4' },
};
const dest = path.resolve(output),
  parent = path.dirname(dest);
fs.mkdirSync(parent, { recursive: true });
if (fs.existsSync(dest)) throw Error('Choose a new output directory: ' + dest);
const staging = fs.mkdtempSync(path.join(parent, '.lesson-'));
try {
  const recipePath = path.join(staging, 'board.json');
  fs.writeFileSync(recipePath, JSON.stringify(recipe));
  execFileSync(process.execPath, [path.join(DESIGN, 'scripts/craft.mjs'), recipePath, '--preview', staging], {
    stdio: 'inherit',
  });
  const built = path.join(staging, 'board');
  const caption = path.join(staging, 'Captions.srt');
  fs.writeFileSync(caption, subtitles(record.words));
  const chapterFile = path.join(staging, 'chapters.txt');
  const chapters = starts.map(
    (at, i) =>
      '[CHAPTER]\nTIMEBASE=1/1000\nSTART=' +
      Math.round(at * 1000) +
      '\nEND=' +
      Math.round((starts[i + 1] ?? record.duration) * 1000) +
      '\ntitle=' +
      lesson.beats[i].headline.join(' ').replace(/([\\;#=])/g, '\\$1'),
  );
  fs.writeFileSync(chapterFile, ';FFMETADATA1\n' + chapters.join('\n') + '\n');
  const fileStem = path.parse(input).name;
  const film = path.join(staging, fileStem + '.mp4');
  execFileSync('ffmpeg', [
    '-nostdin',
    '-v',
    'error',
    '-i',
    path.join(built, 'Picture.mp4'),
    '-i',
    audio,
    '-i',
    caption,
    '-f',
    'ffmetadata',
    '-i',
    chapterFile,
    '-map',
    '0:v:0',
    '-map',
    '1:a:0',
    '-map',
    '2:s:0',
    '-map_chapters',
    '3',
    '-c:v',
    'libx264',
    '-crf',
    '18',
    '-preset',
    'fast',
    '-threads:v',
    '4',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-c:s',
    'mov_text',
    '-metadata:s:s:0',
    'language=eng',
    '-metadata',
    'title=' + lesson.title,
    '-disposition:s:0',
    '0',
    '-movflags',
    '+faststart',
    film,
  ]);
  captionsInitiallyOff(film);
  fs.renameSync(path.join(built, 'Lesson.ecproj'), path.join(staging, fileStem + '.ecproj'));
  fs.rmSync(built, { recursive: true });
  fs.unlinkSync(chapterFile);
  fs.unlinkSync(recipePath);
  fs.renameSync(staging, dest);
  console.log(path.join(dest, path.basename(film)));
} catch (error) {
  console.error('Render files retained in ' + staging);
  throw error;
}

function subtitles(words) {
  const stamp = (s) => new Date(Math.round(s * 1000)).toISOString().slice(11, 23).replace('.', ',');
  let group = [],
    out = '';
  let index = 0;
  for (const [i, w] of words.entries()) {
    group.push(w);
    const next = words[i + 1];
    if (
      next &&
      next.start - w.end < 0.7 &&
      !/[.!?]$/.test(w.word) &&
      group.length < 7 &&
      next.end - group[0].start < 3.5
    )
      continue;
    const end = Math.min(next?.start ?? record.duration, Math.max(group[0].start + 0.3, w.end + 0.17));
    if (end > group[0].start)
      out +=
        ++index +
        '\n' +
        stamp(group[0].start) +
        ' --> ' +
        stamp(end) +
        '\n' +
        group.map((x) => x.word).join(' ') +
        '\n\n';
    group = [];
  }
  return out;
}
