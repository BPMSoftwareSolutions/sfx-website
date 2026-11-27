// FFmpeg's MOV muxer enables the first text track even with -disposition:s:0 0.
// Keep the selectable subtitles, and leave their track disabled at first playback.
import fs from 'node:fs';

export function captionsInitiallyOff(movie) {
  const fd = fs.openSync(movie, 'r+');
  function read(position, length) {
    const bytes = Buffer.alloc(length);
    if (fs.readSync(fd, bytes, 0, length, position) !== length) throw Error('Incomplete MP4 header');
    return bytes;
  }
  function* boxes(start, end) {
    while (start + 8 <= end) {
      const header = read(start, 8);
      let length = header.readUInt32BE(),
        headerSize = 8;
      if (length === 1) {
        length = Number(read(start + 8, 8).readBigUInt64BE());
        headerSize = 16;
      }
      if (length === 0) length = end - start;
      if (length < headerSize || start + length > end) throw Error('Invalid MP4 box length');
      yield { type: header.toString('ascii', 4), start: start + headerSize, end: start + length };
      start += length;
    }
  }
  const child = (parent, type) => [...boxes(parent.start, parent.end)].find((box) => box.type === type);
  try {
    const moov = child({ start: 0, end: fs.fstatSync(fd).size }, 'moov');
    if (!moov) throw Error('Missing MP4 movie header');
    for (const track of boxes(moov.start, moov.end)) {
      if (track.type !== 'trak') continue;
      const handler = child(child(track, 'mdia'), 'hdlr');
      if (!['sbtl', 'subt'].includes(read(handler.start + 8, 4).toString('ascii'))) continue;
      const flags = child(track, 'tkhd').start + 3;
      const value = read(flags, 1);
      value[0] &= ~1;
      fs.writeSync(fd, value, 0, 1, flags);
    }
  } finally {
    fs.closeSync(fd);
  }
}
