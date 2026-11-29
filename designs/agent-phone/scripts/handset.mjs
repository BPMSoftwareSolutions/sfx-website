// Export the actual prototype handset, with transparency, at selected story beats.
// node designs/agent-phone/scripts/handset.mjs <scene> <out-directory> <beat> [beat ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../../sidefx-learning-studio-spatial-v05/scripts/chrome-pipe.mjs';
import { start } from './serve.mjs';

const [id, out, ...beats] = process.argv.slice(2);
if (!out || !beats.length || ![id, ...beats].every(k => /^[a-z][a-z0-9-]*$/.test(k))) throw new Error('Supply a scene, output directory and beat ids.');
const root = fileURLToPath(new URL('../', import.meta.url));
const scene = JSON.parse(fs.readFileSync(path.join(root, 'data/scenes', id + '.json')));
for (const beat of beats) if (!scene.beats.some(b => b.id === beat)) throw new Error('Unknown beat ' + beat);
const { screen: [width, height], bezel } = JSON.parse(fs.readFileSync(path.join(root, 'data/look.json'))).device;
const scale = 2, margin = bezel * 2;
const server = await start(0);
let browser;
try {
  browser = await launch({ executable: process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : undefined), args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion'] });
  fs.mkdirSync(out, { recursive: true });
  const page = await browser.page({ width: (width + (bezel + margin) * 2) * scale, height: (height + (bezel + margin) * 2) * scale, reducedMotion: true });
  for (const beat of beats) {
    await page.goto(server.url + 'prototype.html?' + new URLSearchParams({ scene: id, at: beat, theme: 'light', play: '0' }));
    if (!await page.until("Boolean(document.querySelector('.ap-device .ap-thread, .ap-device .ap-call-stage'))")) throw new Error('No handset rendered.');
    await page.evaluate(`(async () => {
      const phone = document.querySelector('.ap-device');
      document.body.replaceChildren(phone);
      const style = document.createElement('style');
      style.textContent = 'html,body{margin:0!important;padding:0!important;background:transparent!important;overflow:hidden} .ap-device{position:absolute;left:${margin * scale}px;top:${margin * scale}px;transform:scale(${scale});transform-origin:0 0}';
      document.head.append(style);
      await document.fonts.ready;
      phone.getBoundingClientRect();
    })()`);
    if (page.errors.length) throw new Error(page.errors.join('\n'));
    await page.screenshot(path.join(out, id + '-' + beat + '.png'), { transparent: true });
  }
} finally {
  try { if (browser) await browser.close(); } finally { await server.close(); }
}
