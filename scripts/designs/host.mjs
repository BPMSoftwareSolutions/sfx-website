// @ts-check
/**
 * The repository's designs, served on this machine as each is served while it is designed (policy/designs), for the publish tool
 * (scripts/designs/publish.mjs), which captures what each serves for Workbench › Designs. A design is a folder of the designs folder. Each is read when asked for: its title and what it is about from its README
 * (the first heading and the paragraph after it), its pages (its files of the page extensions), and whether it has its own server.
 *
 * Opening a design serves it. One with its own server is started as `node <server> --port <a free port>` from the repository's root, on the
 * loopback host, through the guard scripts/designs/child.mjs, which stops it when the process that started it stops; it is started again when it is
 * opened after it stopped, or after a script of any design changed since it started. Every other design is served from its files by one
 * read-only server of the repository's files (policy/designs files.roots), started the first time one is opened. Nothing is written.
 *
 * Only a checkout has designs to serve: the app never runs this (the deployed image carries no designs; it serves what was published).
 */
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DESIGN_NAME } from '../../src/lib/workbench-paths.js';

/** @typedef {import('../../src/policy/designs.js').DesignsPolicy} DesignsPolicy */
/**
 * @typedef {{name: string, title: string, about: string | null, kind: 'server' | 'files', pages: string[]}} Design
 * @typedef {{state: 'idle' | 'starting' | 'serving' | 'failed', origin?: string, output?: string[], code?: number | null, seconds?: number}} Served
 *   pages: each a path under the design's folder, '' its folder's own address (its server's, or its own page's), first;
 *   origin: where it is served (http://127.0.0.1:<port>); output: the last lines its server printed; code: how its server ended;
 *   seconds: how long it was given to start, when it didn't
 */

/** The guard each design's own server runs under. */
const CHILD = fileURLToPath(new URL('./child.mjs', import.meta.url));

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms).unref());

/** A free port of the host. @param {string} host @returns {Promise<number>} */
const freePort = (host) => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.once('error', reject);
  probe.listen(0, host, () => {
    const { port } = /** @type {net.AddressInfo} */ (probe.address());
    probe.close(() => resolve(port));
  });
});

/** Whether something answers on a port. @param {string} host @param {number} port @returns {Promise<boolean>} */
const answers = (host, port) => new Promise((resolve) => {
  const socket = net.connect({ host, port });
  socket.once('connect', () => { socket.destroy(); resolve(true); });
  socket.once('error', () => resolve(false));
});

/** Markdown as the words it reads as. @param {string} text */
const plain = (text) => text
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/[*_`]+/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/** Text cut to a length at a word, with an ellipsis when cut. @param {string} text @param {number} most */
const cut = (text, most) => (text.length <= most ? text : `${text.slice(0, text.lastIndexOf(' ', most - 1) > most / 2 ? text.lastIndexOf(' ', most - 1) : most - 1)}…`);

/**
 * @param {{ root: string, policy: DesignsPolicy, logger?: {info: Function, warn: Function} }} opts
 *   root: the repository's root, where the designs folder is
 */
export function createDesignHost({ root, policy, logger }) {
  const P = policy;
  const dir = path.join(root, P.folder);
  const named = DESIGN_NAME;
  const host = P.host;

  /** A design's folder, when the name is one. @param {string} name */
  const folderOf = (name) => (named.test(name) ? path.join(dir, name) : null);

  /** Its pages: the page files under its folder, its own page first, as deep as the policy lets. @param {string} folder @returns {string[]} */
  function pageFiles(folder) {
    /** @type {string[]} */
    const found = [];
    /** @param {string} at @param {number} depth */
    const walk = (at, depth) => {
      let entries;
      try { entries = fs.readdirSync(path.join(folder, at), { withFileTypes: true }); } catch { return; }
      for (const e of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
        if (e.name.startsWith('.') || e.name === 'node_modules') continue;
        const rel = at ? `${at}/${e.name}` : e.name;
        if (e.isFile() && P.pages.extensions.includes(path.extname(e.name).toLowerCase())) found.push(rel);
      }
      if (depth < P.pages.depth) for (const e of entries) if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') walk(at ? `${at}/${e.name}` : e.name, depth + 1);
    };
    walk('', 1);
    return found.sort((a, b) => Number(b === P.pages.first) - Number(a === P.pages.first) || a.split('/').length - b.split('/').length || a.localeCompare(b, 'en'));
  }

  /** @param {string} name @returns {Design | null} */
  function read(name) {
    const folder = folderOf(name);
    if (!folder || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) return null;
    const server = fs.existsSync(path.join(folder, P.server.entry));
    const readmeFile = path.join(folder, P.readme);
    const readme = fs.existsSync(readmeFile) ? fs.readFileSync(readmeFile, 'utf8').split(/\r?\n/) : [];
    const head = readme.findIndex((line) => /^#\s+\S/.test(line));
    /** @type {string[]} */
    const para = [];
    for (const line of readme.slice(head + 1)) {
      if (!line.trim()) { if (para.length) break; continue; }
      if (/^(#|>|```|\||- |\* |\d+\. )/.test(line.trim())) { if (para.length) break; continue; }
      para.push(line.trim());
    }
    const files = pageFiles(folder);
    const pageTitle = files[0] ? /<title>([^<]{1,200})<\/title>/i.exec(fs.readFileSync(path.join(folder, files[0]), 'utf8'))?.[1]?.trim() : undefined;
    const title = (head >= 0 ? plain(readme[head].replace(/^#\s+/, '')) : '') || pageTitle || name;
    const own = server || files[0] === P.pages.first;
    const pages = [...(own ? [''] : []), ...files.filter((f) => !(own && f === P.pages.first))];
    if (!pages.length && readme.length) pages.push(P.readme);
    return { name, title, about: para.length ? cut(plain(para.join(' ')), P.about.chars) : null, kind: server ? 'server' : 'files', pages: pages.slice(0, P.pages.most) };
  }

  /* ------------------------------------------------------------ the designs' own servers */

  /** @typedef {{ child: import('node:child_process').ChildProcess, port: number, started: number, state: Served['state'], output: string[], code?: number | null, seconds?: number, ready: Promise<void>, stopping: boolean }} Running */
  /** @type {Map<string, Running>} */
  const running = new Map();

  /** The newest change to a script of any design (policy/designs server.watch): a server imports other designs' scripts. */
  function newestScript() {
    let newest = 0;
    /** @param {string} at */
    const walk = (at) => {
      let entries;
      try { entries = fs.readdirSync(at, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        const file = path.join(at, e.name);
        if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walk(file); continue; }
        if (P.server.watch.extensions.includes(path.extname(e.name).toLowerCase())) newest = Math.max(newest, fs.statSync(file).mtimeMs);
      }
    };
    let designs;
    try { designs = fs.readdirSync(dir, { withFileTypes: true }); } catch { return newest; }
    for (const d of designs) if (d.isDirectory()) walk(path.join(dir, d.name, P.server.watch.folder));
    return newest;
  }

  /** @param {Running} r */
  const stop = (r) => { r.stopping = true; if (r.child.exitCode === null) r.child.kill(); };

  /** @param {string} name @returns {Promise<Running>} */
  async function startServer(name) {
    const port = await freePort(host);
    const child = spawn(process.execPath, [CHILD, path.join(P.folder, name, P.server.entry), P.server.portFlag, String(port)], {
      cwd: root, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    });
    /** @type {Running} */
    const r = { child, port, started: Date.now(), state: 'starting', output: [], ready: Promise.resolve(), stopping: false };
    /** @param {Buffer} chunk */
    const keep = (chunk) => {
      r.output.push(...chunk.toString('utf8').split(/\r?\n/).filter((l) => l.trim()));
      if (r.output.length > P.start.outputLines) r.output.splice(0, r.output.length - P.start.outputLines);
    };
    child.stdout?.on('data', keep);
    child.stderr?.on('data', keep);
    child.stdin?.on('error', () => {});
    // close, not exit: it comes after the last of what it printed is read.
    child.on('close', (code) => {
      r.code = code;
      if (!r.stopping) r.state = 'failed';
      if (running.get(name) === r && r.stopping) running.delete(name);
    });
    child.on('error', (err) => { r.output.push(err.message); r.state = 'failed'; });
    r.ready = (async () => {
      while (r.state === 'starting') {
        if (await answers(host, port)) { r.state = 'serving'; logger?.info('designs: serving', { design: name, port }); return; }
        if (Date.now() - r.started > P.start.giveUpMs) { r.seconds = Math.round(P.start.giveUpMs / 1000); stop(r); r.state = 'failed'; return; }
        await sleep(P.start.probeMs);
      }
    })();
    return r;
  }

  /** @param {Running} r @returns {Served} */
  const servedOf = (r) => ({
    state: r.state,
    ...(r.state === 'serving' ? { origin: `http://${host}:${r.port}` } : {}),
    ...(r.state === 'failed' ? { output: [...r.output], code: r.code ?? null, ...(r.seconds ? { seconds: r.seconds } : {}) } : {}),
  });

  /* ------------------------------------------------------------ the repository's files, for every other design */

  /** @type {Promise<string> | null} */
  let files = null;
  /** @type {http.Server | null} */
  let filesServer = null;

  /** @param {http.IncomingMessage} req @param {http.ServerResponse} res */
  function answerFile(req, res) {
    const fail = (/** @type {number} */ status) => { res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(String(status)); };
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405);
    let parts;
    try { parts = decodeURIComponent(new URL(req.url ?? '/', 'http://files').pathname).split('/').filter(Boolean); } catch { return fail(400); }
    if (!parts.length || !P.files.roots.includes(parts[0]) || parts.some((p) => p.startsWith('.') || p.includes('\\') || p.includes('\0'))) return fail(404);
    const base = path.join(root, parts[0]);
    let file = path.resolve(root, ...parts);
    if (file !== base && !file.startsWith(base + path.sep)) return fail(404);
    try {
      if (fs.statSync(file).isDirectory()) {
        if (!(req.url ?? '').split('?')[0].endsWith('/')) { res.writeHead(301, { location: `${(req.url ?? '').split('?')[0]}/` }); return res.end(); }
        file = path.join(file, P.files.index);
      }
      const stat = fs.statSync(file);
      if (!stat.isFile()) return fail(404);
      res.writeHead(200, { 'content-type': P.files.types[path.extname(file).toLowerCase()] ?? P.files.other, 'content-length': stat.size, 'cache-control': 'no-store' });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
    } catch { return fail(404); }
  }

  /** The repository's files server's origin, started the first time it is asked for. @returns {Promise<string>} */
  function filesOrigin() {
    files ??= new Promise((resolve, reject) => {
      const server = http.createServer(answerFile);
      server.once('error', reject);
      server.listen(0, host, () => {
        filesServer = server;
        server.unref();
        resolve(`http://${host}:${/** @type {net.AddressInfo} */ (server.address()).port}`);
      });
    });
    return files;
  }

  // This process's end ends every server it started, however it ends: each runs under the guard, which ends it when its input closes, and
  // its input is a pipe from this process. Nothing is held on the process itself, so a host that is made and dropped (as the tests do)
  // leaves nothing behind.

  return {
    /** Whether this checkout has a designs folder (the deployed image has none). */
    available: () => fs.existsSync(dir) && fs.statSync(dir).isDirectory(),

    /** Every design, in name order. @returns {Design[]} */
    list() {
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
      return entries.filter((e) => e.isDirectory() && named.test(e.name)).map((e) => read(e.name)).filter((d) => d !== null).sort((a, b) => a.name.localeCompare(b.name, 'en'));
    },

    /** One design, or null when none has that name. @param {string} name */
    find: read,

    /** How a design is served now, without starting it. @param {Design} design @returns {Served} */
    status(design) {
      if (design.kind === 'files') return files ? { state: 'serving' } : { state: 'idle' };
      const r = running.get(design.name);
      return r ? servedOf(r) : { state: 'idle' };
    },

    /**
     * Serve a design: start its server, or the files server, unless it is serving with its scripts as they are; then wait for it to answer,
     * at most policy/designs start.waitMs.
     * @param {Design} design @returns {Promise<Served>}
     */
    async open(design) {
      if (design.kind === 'files') return { state: 'serving', origin: await filesOrigin() };
      let r = running.get(design.name);
      if (r && (r.state === 'failed' || (r.state === 'serving' && newestScript() > r.started))) {
        stop(r);
        running.delete(design.name);
        r = undefined;
      }
      if (!r) {
        r = await startServer(design.name);
        running.set(design.name, r);
      }
      await Promise.race([r.ready, sleep(P.start.waitMs)]);
      return servedOf(r);
    },

    /** Stop every server this host started. */
    async close() {
      for (const r of running.values()) stop(r);
      running.clear();
      await new Promise((resolve) => (filesServer ? filesServer.close(() => resolve(undefined)) : resolve(undefined)));
    },
  };
}

/** @typedef {ReturnType<typeof createDesignHost>} DesignHost */
