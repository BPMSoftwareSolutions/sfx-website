// @ts-check
/**
 * The generated brand assets are valid files of the sizes platforms require (link previews use a
 * 1200x630 PNG; iOS home screens a 180x180 PNG; browsers a 32x32 ICO). Regenerate them with
 * scripts/assets/generate-images.ps1.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PUBLIC_DIR } from '../helpers/real-app.js';

/** @param {string} p */
const read = (p) => fs.readFileSync(path.join(PUBLIC_DIR, p));

/** @param {Buffer} png */
const pngSize = (png) => {
  assert.equal(png.readUInt32BE(0), 0x89504e47, 'PNG signature');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
};

test('social card and touch icon are PNGs of the required sizes', () => {
  assert.deepEqual(pngSize(read('img/og.png')), { width: 1200, height: 630 });
  assert.deepEqual(pngSize(read('apple-touch-icon.png')), { width: 180, height: 180 });
});

test('favicon.ico is a single-image icon and favicon.svg is SVG', () => {
  const ico = read('favicon.ico');
  assert.equal(ico.readUInt16LE(2), 1, 'icon type');
  assert.equal(ico.readUInt16LE(4), 1, 'one image');
  assert.match(read('favicon.svg').toString('utf8'), /^<svg\b/);
});

test('the web manifest is valid JSON and its icons exist', () => {
  const manifest = JSON.parse(read('site.webmanifest').toString('utf8'));
  for (const icon of manifest.icons ?? []) assert.ok(fs.existsSync(path.join(PUBLIC_DIR, icon.src.replace(/^\//, ''))), `icon ${icon.src}`);
});
