// The capability foundation design's server: its review page and its prototype, the Lifecycle view of API catalogue maintenance.
//
//   node designs/capability-foundation/scripts/serve.mjs [--port 4397]
//     /designs/capability-foundation/                     the review page (index.html)
//     /designs/capability-foundation/prototype.html       API catalogue maintenance's page with the Lifecycle view beside Consumers:
//                                                         that design's own page, its addresses read from its folder (<base>), with
//                                                         js/mount.js in place of its script; ?view=lifecycle&step=<n>&theme=<dark|light>
//     /designs/capability-foundation/lifecycle.json       the view's data, assembled and held to its contracts (scripts/lifecycle.mjs)
//
// Everything else under the designs folder is answered by the sibling designs' own servers (API catalogue maintenance, and the
// coding agent for its conversation and Run Analysis), so their pages and data are read where they are kept, never copied. The
// prototype lives at this design's own address, so Workbench › Designs serves it as published (scripts/designs/publish.mjs).
// review() starts it on a free port for scripts/look.mjs.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { start as catalogue } from '../../api-catalogue-maintenance/scripts/serve.mjs';
import { start as agent } from '../../coding-agent/scripts/serve.mjs';
import { data, validator } from './lifecycle.mjs';

const root = new URL('../', import.meta.url),
  base = '/designs/capability-foundation/',
  shell = '/designs/api-catalogue-maintenance/';
const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  json: 'application/json',
  svg: 'image/svg+xml',
  md: 'text/plain',
};
/** API catalogue maintenance's page, as that design keeps it, with the Lifecycle view mounted on it. */
const prototype = () =>
  fs
    .readFileSync(new URL('../api-catalogue-maintenance/prototype.html', root), 'utf8')
    .replace('<head>', '<head>\n<base href="' + shell + '">')
    .replace('src="js/prototype.js"', 'src="' + base + 'js/mount.js"')
    .replace('</head>', '<link rel="stylesheet" href="' + base + 'styles/lifecycle.css">\n</head>');

export async function review(port = 0) {
  const cat = await catalogue(0),
    coding = await agent(0);
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost'),
        p = url.pathname;
      const send = (type, body) => {
        res.writeHead(200, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store' });
        res.end(body);
      };
      if (p === '/' || p === base.slice(0, -1)) {
        res.writeHead(302, { location: base + url.search });
        return res.end();
      }
      if (p === base || p === base + 'index.html') return send('text/html', fs.readFileSync(new URL('index.html', root)));
      if (p === base + 'prototype.html') return send('text/html', prototype());
      if (p === base + 'lifecycle.json') return send('application/json', JSON.stringify(data()));
      if (p === base + 'js/validate-circuit.js') return send('text/javascript', validator().module('circuit'));
      if (p.startsWith(base)) {
        const file = p.slice(base.length),
          type = types[file.split('.').at(-1)];
        if (req.method !== 'GET' || !type || !/^([a-z0-9-]+\/)*[a-z0-9.-]+$/.test(file)) {
          res.writeHead(404);
          return res.end();
        }
        return send(type, fs.readFileSync(new URL(file, root)));
      }
      const upstream = new URL(
        p.startsWith('/designs/coding-agent/') ||
        p.startsWith('/designs/run-analysis/') ||
        p.startsWith('/fonts/') ||
        p.startsWith('/css/') ||
        p.startsWith('/src/')
          ? coding.url
          : cat.url,
      );
      const up = http.request(
        {
          hostname: upstream.hostname,
          port: upstream.port,
          path: req.url,
          method: req.method,
          headers: { ...req.headers, host: upstream.host },
        },
        (r) => {
          res.writeHead(r.statusCode, r.headers);
          r.pipe(res);
        },
      );
      up.on('error', (e) => {
        res.statusCode = 502;
        res.end(e.message);
      });
      req.pipe(up);
    } catch (e) {
      res.statusCode = e.code === 'ENOENT' ? 404 : 500;
      res.end(e.message);
    }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
  const origin = 'http://127.0.0.1:' + server.address().port;
  return {
    origin,
    url: origin + base + 'prototype.html?view=lifecycle',
    close: async () => {
      server.closeAllConnections();
      server.close();
      await Promise.all([cat.close(), coding.close()]);
    },
  };
}
if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--port'),
    h = await review(i < 0 ? 4397 : Number(process.argv[i + 1]));
  console.log(h.origin + base);
}
