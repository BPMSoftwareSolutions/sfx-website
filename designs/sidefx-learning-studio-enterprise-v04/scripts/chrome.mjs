// Headless Chrome for the design's tools: run a page and read what it wrote, or take a screenshot. Every run uses a
// throwaway profile that is removed afterwards, starts no server and leaves no process behind.
//
// The browser is the installed Chrome; set CHROME to another executable to use that instead.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

/** Runs headless Chrome with a fresh profile and returns what it printed. */
export function chrome(args, { budget = 6000 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'lx-chrome-'));
  try {
    return execFileSync(chromePath, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--allow-file-access-from-files', `--user-data-dir=${profile}`, `--virtual-time-budget=${budget}`, ...args],
    { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'], timeout: 120000 });
  } finally {
    rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
}

/** Writes an HTML page to a temporary folder; returns its file URL and a function that removes it. */
export function tempPage(markup) {
  const dir = mkdtempSync(join(tmpdir(), 'lx-page-'));
  const file = join(dir, 'page.html');
  writeFileSync(file, markup);
  return { url: pathToFileURL(file).href, dispose: () => rmSync(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }) };
}

/** Opens a page and returns the text of its <pre id="out"> once the page has settled (a page writes its results there). */
export function readOut(url, { width = 1700, height = 1000, budget = 9000 } = {}) {
  const dom = chrome([`--window-size=${width},${height}`, '--dump-dom', url], { budget });
  const m = dom.match(/<pre id="out">([\s\S]*?)<\/pre>/);
  if (!m) throw new Error('The page wrote no <pre id="out">: ' + url);
  return m[1].replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
}

/** Takes a screenshot of a page at a window size. */
export function screenshot(url, out, { width = 1440, height = 1000, budget = 6000 } = {}) {
  chrome([`--window-size=${width},${height}`, `--screenshot=${out}`, url], { budget });
  return out;
}
