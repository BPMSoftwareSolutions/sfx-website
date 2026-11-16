// Wraps a single PNG into an .ico container (PNG-compressed ICO entries are supported by all
// modern browsers and Windows Vista+).  Usage: node png-to-ico.mjs <input.png> <output.ico>
import { readFileSync, writeFileSync } from 'node:fs';

const [, , input, output] = process.argv;
if (!input || !output) {
  console.error('usage: node png-to-ico.mjs <input.png> <output.ico>');
  process.exit(2);
}

const png = readFileSync(input);
if (png.readUInt32BE(0) !== 0x89504e47) throw new Error(`${input} is not a PNG`);
const width = png.readUInt32BE(16);
const height = png.readUInt32BE(20);

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // image count

const entry = Buffer.alloc(16);
entry.writeUInt8(width >= 256 ? 0 : width, 0);
entry.writeUInt8(height >= 256 ? 0 : height, 1);
entry.writeUInt8(0, 2); // palette colours
entry.writeUInt8(0, 3); // reserved
entry.writeUInt16LE(1, 4); // colour planes
entry.writeUInt16LE(32, 6); // bits per pixel
entry.writeUInt32LE(png.length, 8); // image size
entry.writeUInt32LE(header.length + entry.length, 12); // offset

writeFileSync(output, Buffer.concat([header, entry, png]));
console.log(`wrote ${output} (${width}x${height}, ${png.length + 22} bytes)`);
