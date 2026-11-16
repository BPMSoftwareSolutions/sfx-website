// Does the headless browser open and take one shot? Working file of this flight.
import path from 'node:path';
import fs from 'node:fs';
import { openChrome } from './cdp.mjs';
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const t0 = Date.now();
const timer = setTimeout(() => { console.log('timed out opening the browser after', Date.now() - t0, 'ms'); process.exit(2); }, 25000);
const b = await openChrome('C:/Program Files/Google/Chrome/Application/chrome.exe', path.join(out, '.chrome-profile'));
console.log('opened in', Date.now() - t0, 'ms');
const png = await b.shot('data:text/html,<h1>ok</h1>', { width: 400, height: 200, scale: 1, mobile: false });
clearTimeout(timer);
console.log('shot bytes', png.length);
await b.close();
process.exit(0);
