// Resolve native dependencies for the worker and report the versions used for a delivery.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cliOf, appOf, loadSuite } from '../../designs/craft-suite/scripts/suite.mjs';

export const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options });
export const digest = (value) => createHash('sha256').update(value).digest('hex');
export async function fileHash(file) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
export function requireEncoders(profile, spoken) {
  const required = profile.container === 'mp4' ? [] : ['libvpx-vp9'];
  if (spoken) required.push(profile.container === 'mp4' ? 'aac' : 'libopus');
  const available = new Set(
    run('ffmpeg', ['-hide_banner', '-encoders'])
      .split('\n')
      .map((line) => line.trim().split(/\s+/)[1])
  );
  for (const codec of required)
    if (!available.has(codec)) throw new Error('FFmpeg is missing encoder ' + codec + ' for ' + profile.container + '.');
}
export function toolchain(spoken) {
  const chrome =
    process.env.CHROME ||
    {
      darwin: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      win32: path.join(process.env.ProgramFiles ?? 'C:/Program Files', 'Google/Chrome/Application/chrome.exe')
    }[process.platform] ||
    'google-chrome';
  const version = (bin, flag) => run(bin, [flag]).trim().split(/\r?\n/)[0];
  const versions = {
    node: process.version,
    chrome: version(chrome, '--version'),
    ffmpeg: version('ffmpeg', '-version'),
    ffprobe: version('ffprobe', '-version')
  };
  if (spoken) {
    const suite = loadSuite();
    versions.filmcraft = version(cliOf(suite, 'filmcraft'), '--version');
    if (versions.filmcraft.split(/\s+/).at(-1) !== appOf(suite, 'filmcraft').version)
      throw new Error('FilmCraft version differs from the repository pin.');
  }
  return { chrome, versions };
}
