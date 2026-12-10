import fs from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import Ajv from 'ajv';
import standalone from 'ajv/dist/standalone/index.js';
import { iconSprite } from '../../../src/views/workbench/icons.js';

const root = new URL('../', import.meta.url),
  base = '/designs/capability-foundation/';
const read = (p) => fs.readFileSync(new URL(p, root), 'utf8');
const json = (p) => JSON.parse(read(p));
const schema = (k) => json('contracts/first-' + k + '.draft.schema.json');
const compiler = () => new Ajv({ allErrors: true, code: { source: true, esm: true }, unicodeRegExp: true });
function checked(check, value, key) {
  if (!check(value)) throw Error(key + ' ' + JSON.stringify(check.errors));
  return value;
}
export function bundle() {
  const a = compiler(),
    meta = checked(a.compile(schema('foundation')), json('data/foundation.json'), 'foundation');
  const validate = a.compile(schema('scene'));
  const scenes = meta.order.map((id) => checked(validate, json('data/scenes/' + id + '.json'), id));
  return { ...meta, scenes };
}
export function validator() {
  const a = compiler();
  return standalone(a, a.compile(schema('scene').$defs.declaration));
}
export const sprite = () =>
  String(iconSprite().value ?? iconSprite()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
const shared = {
  'js/sha256.js': '../api-catalogue-maintenance/js/sha256.js',
  'styles/tokens.css': '../circuit-maintenance/styles/circuit.css',
};
function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === base.slice(0, -1)) {
    res.writeHead(302, { location: base + url.search });
    return res.end();
  }
  const p =
    url.pathname === '/designs/api-catalogue-maintenance/js/sha256.js'
      ? 'js/sha256.js'
      : url.pathname.startsWith(base)
        ? url.pathname.slice(base.length) || 'index.html'
        : '';
  const mime = {
    html: 'text/html',
    js: 'text/javascript',
    css: 'text/css',
    json: 'application/json',
    svg: 'image/svg+xml',
    md: 'text/plain',
  }[p.split('.').at(-1)];
  if (req.method !== 'GET' || !mime || !/^([a-z0-9-]+\/)*[a-z0-9.-]+$/.test(p)) {
    res.writeHead(404);
    return res.end();
  }
  try {
    let body =
      p === 'bundle.json'
        ? JSON.stringify(bundle())
        : p === 'icons.svg'
          ? sprite()
          : p === 'js/validate.js'
            ? validator()
            : read(shared[p] ?? p);
    if (p === 'styles/tokens.css')
      body = body.slice(body.indexOf(':root'), body.indexOf('}', body.indexOf('[data-theme="light"]')) + 1);
    res.writeHead(200, { 'content-type': mime + '; charset=utf-8', 'cache-control': 'no-store' });
    res.end(body);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500);
    res.end(e.message);
  }
}
export function start(port = 0) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(serve);
    server
      .on('error', reject)
      .listen(port, '127.0.0.1', () =>
        resolve({ url: 'http://127.0.0.1:' + server.address().port + base, close: () => server.close() }),
      );
  });
}
import { preview } from './lifecycle.mjs';
export function review(port = 0) {
  return preview(serve, port);
}
if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--port');
  console.log((await review(i < 0 ? 4197 : Number(process.argv[i + 1]))).url);
}
