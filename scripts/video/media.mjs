// Mux the captured picture, verify the delivery and produce a shot contact sheet with FFmpeg.
import fs from 'node:fs';
import path from 'node:path';
import { run } from './tools.mjs';
import { chaptersFor, filmTime } from './plan.mjs';

export function packageMovie({ out, elementary, mix, scene, profile, layer, work }) {
  const chapters = chaptersFor(scene, mix);
  const models = new Set(
    scene.objects.flatMap((id) => {
      const type = layer.catalog[id];
      return [...type.parts, ...type.rig.joints.flatMap((j) => j.parts)].filter((p) => p.solid).map((p) => p.solid);
    })
  );
  const credits = [...models]
    .map((id) => layer.layer.solid?.imports?.assets[id])
    .filter(Boolean)
    .map((a) => a.credit + ' ' + a.source);
  const escape = (text) => text.replace(/([\\=;#\n])/g, '\\$1');
  const comment = [scene.source?.description ?? scene.about, ...credits].join('\n');
  const meta = [
    ';FFMETADATA1',
    'title=' + escape(scene.title),
    'comment=' + escape(comment),
    ...chapters.flatMap((c) => [
      '[CHAPTER]',
      'TIMEBASE=1/1000',
      'START=' + c.start,
      'END=' + c.end,
      'title=' + escape(c.title)
    ])
  ];
  const tags = path.join(work, 'chapters.ffmeta');
  fs.writeFileSync(tags, meta.join('\n') + '\n');
  const mp4 = profile.container === 'mp4',
    metadata = mix.audio ? '2' : '1';
  const inputs = ['-r', String(profile.fps), '-f', 'h264', '-i', elementary];
  if (mix.audio) inputs.push('-i', mix.audio);
  run('ffmpeg', [
    '-v',
    'error',
    '-y',
    ...inputs,
    '-f',
    'ffmetadata',
    '-i',
    tags,
    '-map',
    '0:v:0',
    ...(mix.audio
      ? [
          '-map',
          '1:a:0',
          '-c:a',
          mp4 ? 'aac' : 'libopus',
          '-b:a',
          String(profile.audioBitrate),
          '-ar',
          '48000',
          '-ac',
          '2',
          '-metadata:s:a:0',
          'language=eng'
        ]
      : []),
    '-map_metadata',
    metadata,
    '-map_chapters',
    metadata,
    ...(mp4
      ? [
          '-c:v',
          'copy',
          '-tag:v',
          'avc1',
          '-bsf:v',
          'h264_metadata=sample_aspect_ratio=1/1:video_full_range_flag=0:colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
          '-movflags',
          '+faststart'
        ]
      : [
          '-c:v',
          'libvpx-vp9',
          '-vf',
          'setsar=1',
          '-row-mt',
          '1',
          '-deadline',
          'good',
          '-cpu-used',
          '4',
          '-b:v',
          String(profile.videoBitrate)
        ]),
    '-color_range',
    'tv',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    out
  ]);
  return chapters.length;
}

export function verifyMovie(movie, profile, frames, audio, chapters) {
  const info = JSON.parse(
    run('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-show_chapters', '-of', 'json', movie])
  );
  const video = info.streams.find((s) => s.codec_type === 'video'),
    sound = info.streams.find((s) => s.codec_type === 'audio');
  const mp4 = profile.container === 'mp4';
  if (
    video?.codec_name !== (mp4 ? 'h264' : 'vp9') ||
    video.width !== profile.width ||
    video.height !== profile.height ||
    Number(video.nb_read_packets) !== frames ||
    video.r_frame_rate !== profile.fps + '/1' ||
    video.color_space !== 'bt709'
  )
    throw new Error('Video stream differs from the delivery profile.');
  if (
    Boolean(sound) !== Boolean(audio) ||
    (audio && (sound.codec_name !== (mp4 ? 'aac' : 'opus') || sound.channels !== 2 || sound.sample_rate !== '48000'))
  )
    throw new Error('Audio stream differs from the delivery profile.');
  if (info.chapters.length !== chapters || info.streams.some((s) => s.codec_type === 'subtitle'))
    throw new Error('Unexpected chapter or subtitle stream.');
  run('ffmpeg', ['-v', 'error', '-xerror', '-i', movie, '-map', '0:v:0', '-map', '0:a?', '-f', 'null', '-']);
}

export function contactSheet(movie, out, scene, mix, profile, work) {
  const shots = scene.tracks.filter((t) => t.shot).sort((a, b) => a.start - b.start);
  const times = new Set();
  const mark = (t) =>
    times.add(Math.max(0, Math.min(Math.ceil(mix.seconds * profile.fps) - 1, Math.floor(t * profile.fps))));
  mark(0);
  for (const [i, shot] of shots.entries()) {
    const start = filmTime(mix.spans, shot.start);
    const end = filmTime(
      mix.spans,
      Math.min(shot.start + (shot.seconds ?? Infinity), shots[i + 1]?.start ?? scene.time.seconds)
    );
    if (end > start) mark((start + end) / 2);
  }
  mark(mix.seconds);
  // Seek to each sampled frame. The contact sheet is review output; these labels and tiles never enter the film.
  const dir = fs.mkdtempSync(path.join(work, 'shots-'));
  for (const [i, frame] of [...times].sort((a, b) => a - b).entries()) {
    const still = path.join(dir, String(i).padStart(6, '0') + '.jpg');
    run('ffmpeg', [
      '-v',
      'error',
      '-ss',
      String(Math.max(0, (frame - 0.5) / profile.fps)),
      '-i',
      movie,
      '-frames:v',
      '1',
      '-vf',
      'scale=240:180:force_original_aspect_ratio=decrease,pad=240:180:(ow-iw)/2:(oh-ih)/2',
      '-y',
      still
    ]);
    if (!fs.existsSync(still)) throw new Error('Missing review frame ' + frame);
  }
  const cols = Math.ceil(Math.sqrt(times.size)),
    rows = Math.ceil(times.size / cols);
  run('ffmpeg', [
    '-v',
    'error',
    '-i',
    path.join(dir, '%06d.jpg'),
    '-vf',
    'tile=' + cols + 'x' + rows,
    '-frames:v',
    '1',
    '-y',
    out
  ]);
}
