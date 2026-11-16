// Flight frontier-compose-orchestration-f1-20261115, discovery between revisions 1 and 2 (2026-11-16): the observed
// suite's peak heap against the CI's 4096 MB. Loaded into every process of a test run through NODE_OPTIONS:
//   NODE_OPTIONS="--max-old-space-size=4096 --require <this file>" node --test test/contracts/observed.test.js
// Samples this process's heap every 250 ms and writes its peak beside this file on exit (heap-<pid>.json, not kept:
// the figures are in the revision's discovery record).
const fs = require('node:fs');
const path = require('node:path');
const v8 = require('node:v8');

let peakHeap = 0;
let peakRss = 0;
let peakAt = 0;
const t0 = Date.now();
const sample = () => {
  const m = process.memoryUsage();
  if (m.heapUsed > peakHeap) { peakHeap = m.heapUsed; peakAt = Date.now() - t0; }
  if (m.rss > peakRss) peakRss = m.rss;
};
setInterval(sample, 250).unref();
process.on('exit', () => {
  sample();
  fs.writeFileSync(path.join(__dirname, `heap-${process.pid}.json`), JSON.stringify({
    argv: process.argv.slice(1).join(' ').slice(-120), peakHeapMB: Math.round(peakHeap / 1048576), peakRssMB: Math.round(peakRss / 1048576),
    peakAtS: Math.round(peakAt / 1000), limitMB: Math.round(v8.getHeapStatistics().heap_size_limit / 1048576), seconds: Math.round((Date.now() - t0) / 1000),
  }));
});
