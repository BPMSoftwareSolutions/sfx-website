// @ts-check
/**
 * Read-only source for contracts/policy/youtube-csp.schema.json: the frame and image sources of the CSP in
 * src/policy/http.json, as plain data. The schema decides whether they allow the YouTube origins of the
 * publishing policy; nothing here asserts anything.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const http = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'policy', 'http.json'), 'utf8'));
const directives = http?.csp?.directives;
if (!directives || !Array.isArray(directives['img-src'])) throw new Error('src/policy/http.json: csp.directives["img-src"] not found');

/** The CSP sources the YouTube embeds and thumbnails depend on. */
export const youtubeCsp = {
  frameSrc: directives['frame-src'] ?? [],
  imgSrc: directives['img-src'],
};
