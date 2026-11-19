// Captures a page of the preview, for review: at a width, scrolled to a position or to an element. The page loads in a
// frame, so it can be prepared first (disclosures opened, a flow picked) and scrolled wherever it scrolls: the Workbench
// shell scrolls an inner container, not the document.
//
//   node scripts/screenshot.mjs <page.html> --out <file.png> [--width 1440] [--height 1000]
//        [--at <y>]                 scroll the page's scrolling container to y
//        [--element <id>]           scroll an element to the top
//        [--selector <css>]         scroll the first element the selector matches to the top
//        [--open <css selector>]    open every <details> the selector matches first (a closed Reveal flow, a disclosure)
//        [--pick <css selector>]    check the radio or checkbox the selector matches first (a diagram's flow picker)
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { screenshot, tempPage } from './chrome.mjs';

const args = process.argv.slice(2);
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const target = pathToFileURL(resolve(args[0])).href;
const width = Number(flag('--width', 1440));
const height = Number(flag('--height', 1000));
const out = resolve(flag('--out', 'screenshot.png'));
const q = (s) => JSON.stringify(s ?? null);

const frame = tempPage(`<!doctype html><meta charset=utf-8><style>html,body{margin:0;overflow:hidden}</style><iframe id=f src="${target}" style="width:${width}px;height:${height}px;border:0"></iframe><script>
document.getElementById('f').onload = function () {
  var d = document.getElementById('f').contentDocument;
  var open = ${q(flag('--open'))}, pick = ${q(flag('--pick'))}, at = ${q(flag('--at'))}, id = ${q(flag('--element'))}, sel = ${q(flag('--selector'))};
  if (open) d.querySelectorAll(open).forEach(function (x) { x.open = true; });
  if (pick) d.querySelectorAll(pick).forEach(function (x) { x.checked = true; x.dispatchEvent(new Event('change', { bubbles: true })); });
  var el = sel ? d.querySelector(sel) : id ? d.getElementById(id) : null;
  if ((sel || id) && !el) { d.body.innerHTML = '<p style="color:red;font:20px sans-serif">No element ' + (sel || id) + '</p>'; return; }
  if (el) el.scrollIntoView({ block: 'start' });
  else if (at !== null) {
    // The element that scrolls furthest is the page's scroller.
    var all = [d.scrollingElement].concat(Array.prototype.slice.call(d.querySelectorAll('main, [class*="main"], [class*="scroll"]')));
    var best = all.filter(Boolean).sort(function (a, b) { return (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight); })[0];
    best.scrollTop = Number(at);
  }
};</script>`);
try { console.log(screenshot(frame.url, out, { width, height })); } finally { frame.dispose(); }
