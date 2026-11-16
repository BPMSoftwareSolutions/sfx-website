// @ts-check
/**
 * Image identification from the bytes themselves (never from a file name or a client's Content-Type):
 * the type, and the pixel size where the format states it in its header.
 */

/**
 * @param {Buffer} b
 * @returns {{contentType: 'image/png'|'image/jpeg'|'image/gif'|'image/webp'|'image/svg+xml', width?: number, height?: number} | null}
 */
export function sniffImage(b) {
  if (b.length >= 24 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) {
    return { contentType: 'image/png', ...size(b.readUInt32BE(16), b.readUInt32BE(20)) };
  }
  if (b.length >= 10 && (b.toString('latin1', 0, 6) === 'GIF87a' || b.toString('latin1', 0, 6) === 'GIF89a')) {
    return { contentType: 'image/gif', ...size(b.readUInt16LE(6), b.readUInt16LE(8)) };
  }
  if (b.length >= 16 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    return { contentType: 'image/webp', ...webpSize(b) };
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return { contentType: 'image/jpeg', ...jpegSize(b) };
  }
  if (isSvg(b)) return { contentType: 'image/svg+xml' };
  return null;
}

/** @param {number} width @param {number} height */
function size(width, height) {
  return width > 0 && height > 0 && width <= 20000 && height <= 20000 ? { width, height } : {};
}

/** @param {Buffer} b */
function webpSize(b) {
  const chunk = b.toString('latin1', 12, 16);
  if (chunk === 'VP8X' && b.length >= 30) return size(1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3));
  if (chunk === 'VP8 ' && b.length >= 30) return size(b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff);
  if (chunk === 'VP8L' && b.length >= 25) {
    const bits = b.readUInt32LE(21);
    return size((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
  }
  return {};
}

/** @param {Buffer} b */
function jpegSize(b) {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return {};
    const marker = b[i + 1];
    const length = b.readUInt16BE(i + 2);
    // Start-of-frame markers (baseline, progressive, ...) carry the dimensions; DHT/JPG/DAC do not.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return size(b.readUInt16BE(i + 7), b.readUInt16BE(i + 5));
    }
    i += 2 + length;
  }
  return {};
}

/** An XML document whose root element is <svg>: optional BOM, XML declaration, comments and doctype first. @param {Buffer} b */
function isSvg(b) {
  const head = b.toString('utf8', 0, Math.min(b.length, 4096)).replace(/^﻿/, '');
  const rest = head.replace(/^\s*(?:<\?xml[^>]*\?>\s*)?(?:<!--[\s\S]*?-->\s*|<!DOCTYPE[^>]*>\s*)*/i, '');
  return /^<svg[\s>]/i.test(rest);
}
