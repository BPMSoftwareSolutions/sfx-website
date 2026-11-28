// Publish a verified delivery to the owner's YouTube channel. Used by produce.mjs:
//   npm run video -- youtube-sign-in                         once: the owner signs in with the Google account that manages the channel
//   npm run video -- publish <delivery-dir> [--dry-run] [--privacy private|unlisted|public]
// The OAuth client and the session are the owner's, kept at the policy's youtube.client and youtube.session paths, never in the repository.
// Every answer Google gives is validated against its contract (contracts/video/youtube-*.schema.json, google-error) before a member is read.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { checked, here, json, settings } from './plan.mjs';

const Y = settings.youtube;
const ROOT = path.resolve(here, '../..');
const home = (p) => path.join(os.homedir(), p.slice(2));
const progress = (message) => process.stderr.write(message + '\n');

// The owner's OAuth client (a Desktop app client from Google Cloud), validated before a member is read.
function client() {
  const file = home(Y.client);
  if (!fs.existsSync(file))
    throw new Error('No OAuth client at ' + Y.client + '. scripts/video/README.md (Publish to YouTube) says how to create one.');
  return checked('youtube-client', json(file), Y.client).installed;
}

// Google's answer: a refusal is validated and reported with its own message; an answer is validated against its contract before it is used.
async function answer(response, kind, what) {
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(what + ': Google answered ' + response.status + ' without JSON.');
  }
  if (!response.ok) {
    const { error, error_description } = checked('google-error', body, what + ' (refusal)');
    const said =
      typeof error === 'string'
        ? error + (error_description ? ': ' + error_description : '')
        : error.message + (error.errors?.[0]?.reason ? ' [' + error.errors[0].reason + ']' : '');
    throw Object.assign(new Error(what + ' refused (' + response.status + '): ' + said), { status: response.status });
  }
  return checked(kind, body, what);
}

// Once: the owner signs in in their own browser (a loopback redirect with PKCE); the refresh token is kept readable by the owner alone.
export async function signIn() {
  const c = client();
  const verifier = randomBytes(48).toString('base64url'),
    state = randomBytes(16).toString('hex');
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const redirect = 'http://127.0.0.1:' + server.address().port;
  const url =
    Y.authorize +
    '?' +
    new URLSearchParams({
      client_id: c.client_id,
      redirect_uri: redirect,
      response_type: 'code',
      scope: Y.scope,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
      state,
      access_type: 'offline',
      prompt: 'consent'
    });
  const code = await new Promise((resolve, reject) => {
    server.on('request', (req, res) => {
      const q = new URL(req.url, redirect).searchParams;
      if (!q.has('code') && !q.has('error')) return void res.writeHead(404).end();
      const ok = q.get('state') === state && q.has('code');
      res.writeHead(ok ? 200 : 400, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(ok ? 'Signed in. You can close this tab.' : 'Sign-in did not complete: ' + (q.get('error') ?? 'state mismatch'));
      ok ? resolve(q.get('code')) : reject(new Error('Sign-in did not complete: ' + (q.get('error') ?? 'state mismatch')));
    });
    progress('Sign in with the Google account that manages the channel (choose the channel if asked):\n' + url);
    if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
  }).finally(() => server.close());
  const token = await answer(
    await fetch(Y.token, {
      method: 'POST',
      body: new URLSearchParams({
        code,
        client_id: c.client_id,
        client_secret: c.client_secret,
        redirect_uri: redirect,
        grant_type: 'authorization_code',
        code_verifier: verifier
      })
    }),
    'youtube-token',
    'Google sign-in'
  );
  if (!token.scope.split(' ').includes(Y.scope)) throw new Error('The YouTube permission was not granted; sign in again and allow it.');
  if (!token.refresh_token)
    throw new Error('Google granted no refresh token. Remove the app at myaccount.google.com/permissions and sign in again.');
  const session = checked(
    'youtube-session',
    { version: 1, clientId: c.client_id, scope: Y.scope, refreshToken: token.refresh_token, signedIn: new Date().toISOString() },
    'the YouTube session'
  );
  const file = home(Y.session);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(session, null, 2) + '\n', { mode: 0o600 });
  fs.chmodSync(file, 0o600);
  return Y.session;
}

// A fresh access token from the owner's session.
async function accessToken() {
  const c = client(),
    file = home(Y.session);
  if (!fs.existsSync(file)) throw new Error('Not signed in to YouTube. Run: npm run video -- youtube-sign-in');
  const session = checked('youtube-session', json(file), Y.session);
  if (session.clientId !== c.client_id) throw new Error('The YouTube session was granted to another OAuth client. Sign in again.');
  const token = await answer(
    await fetch(Y.token, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: c.client_id,
        client_secret: c.client_secret,
        refresh_token: session.refreshToken,
        grant_type: 'refresh_token'
      })
    }),
    'youtube-token',
    'Google session'
  );
  return token.access_token;
}

// The description: the edition's paragraphs, the scene's own source note, then the delivery's chapters as YouTube timestamps when YouTube
// would make chapters of them (enough of them, the first at 0:00, each long enough).
export function descriptionOf(youtube, scene, chapters, limits = Y.limits) {
  const clock = (ms) => {
    const s = Math.floor(ms / 1000),
      h = Math.floor(s / 3600),
      m = Math.floor((s % 3600) / 60),
      two = (n) => String(n).padStart(2, '0');
    return (h ? h + ':' + two(m) : String(m)) + ':' + two(s % 60);
  };
  const parts = [...youtube.description];
  if (scene.source?.description) parts.push(scene.source.description);
  const chaptered =
    chapters.length >= limits.chapters && chapters[0].start === 0 && chapters.every((c) => c.end - c.start >= limits.chapterSeconds * 1000);
  if (chaptered) parts.push(chapters.map((c) => clock(c.start) + ' ' + c.title).join('\n'));
  const text = parts.join('\n\n');
  if (/[<>]/.test(text)) throw new Error('A YouTube description cannot hold angle brackets.');
  if (Buffer.byteLength(text) > limits.descriptionBytes)
    throw new Error('The description is ' + Buffer.byteLength(text) + ' bytes; YouTube takes ' + limits.descriptionBytes + '.');
  return text;
}

// What publishing a delivery sends, and where its record goes; nothing is sent here.
export function publicationOf({ dir, receipt, edition, scene, privacy }) {
  const y = edition.youtube;
  if (!y) throw new Error('Edition ' + edition.id + ' declares no youtube publication.');
  const has = (name) => receipt.files.some((f) => f.name === name);
  const movie = receipt.edition + '.' + receipt.profile.container;
  return {
    movie: path.join(dir, movie),
    type: receipt.profile.container === 'mp4' ? 'video/mp4' : 'video/webm',
    thumbnail: has('thumbnail.jpg') ? path.join(dir, 'thumbnail.jpg') : null,
    captions: has(receipt.edition + '.srt') ? path.join(dir, receipt.edition + '.srt') : null,
    asked: privacy ?? y.privacy,
    language: y.language,
    captionTrack: y.captionTrack,
    record: path.join(ROOT, Y.publications, receipt.production, receipt.edition, receipt.inputDigest + '.json'),
    resource: {
      snippet: {
        title: y.title,
        description: descriptionOf(y, scene, receipt.chapters),
        tags: y.tags,
        categoryId: y.category,
        defaultLanguage: y.language,
        defaultAudioLanguage: y.language
      },
      status: { privacyStatus: privacy ?? y.privacy, selfDeclaredMadeForKids: y.madeForKids }
    }
  };
}

// A resumable upload, a chunk at a time; after a dropped connection or a server error it asks YouTube how much it holds and goes on from there.
async function upload(token, plan) {
  const size = fs.statSync(plan.movie).size;
  const begun = await fetch(Y.videos + '?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + token,
      'content-type': 'application/json; charset=UTF-8',
      'x-upload-content-length': String(size),
      'x-upload-content-type': plan.type
    },
    body: JSON.stringify(plan.resource)
  });
  if (!begun.ok) await answer(begun, 'youtube-video', 'YouTube upload');
  const session = begun.headers.get('location');
  if (!session) throw new Error('YouTube began the upload without a session address.');
  const fd = fs.openSync(plan.movie, 'r');
  try {
    let sent = 0,
      failures = 0;
    for (;;) {
      let response;
      try {
        const length = Math.min(Y.chunkBytes, size - sent),
          chunk = Buffer.alloc(length);
        fs.readSync(fd, chunk, 0, length, sent);
        response = await fetch(session, {
          method: 'PUT',
          redirect: 'manual',
          headers: { authorization: 'Bearer ' + token, 'content-range': 'bytes ' + sent + '-' + (sent + length - 1) + '/' + size },
          body: chunk
        });
      } catch (error) {
        response = null;
        if (++failures > Y.retries) throw error;
      }
      if (response && (response.status === 200 || response.status === 201)) return answer(response, 'youtube-video', 'YouTube upload');
      if (response && response.status !== 308 && response.status < 500) await answer(response, 'youtube-video', 'YouTube upload');
      if (response?.status !== 308) {
        if (response && ++failures > Y.retries) await answer(response, 'youtube-video', 'YouTube upload');
        await new Promise((resolve) => setTimeout(resolve, 2 ** failures * 1000));
        try {
          response = await fetch(session, {
            method: 'PUT',
            redirect: 'manual',
            headers: { authorization: 'Bearer ' + token, 'content-range': 'bytes */' + size }
          });
        } catch (error) {
          if (++failures > Y.retries) throw error;
          continue;
        }
        if (response.status === 200 || response.status === 201) return answer(response, 'youtube-video', 'YouTube upload');
        if (response.status !== 308) continue;
      } else failures = 0;
      const held = response.headers.get('range');
      sent = held ? Number(held.split('-')[1]) + 1 : 0;
      progress('Uploaded ' + Math.round((100 * sent) / size) + '% of ' + path.basename(plan.movie));
    }
  } finally {
    fs.closeSync(fd);
  }
}

// The delivery on YouTube: the movie, then (recorded at once, so it is never uploaded twice) its thumbnail and its captions.
export async function publish(plan, { production, edition }) {
  if (fs.existsSync(plan.record)) {
    const was = checked('publication', json(plan.record), plan.record);
    progress('Already published: ' + was.url);
    return was;
  }
  const token = await accessToken();
  const video = await upload(token, plan);
  const record = {
    version: 1,
    production,
    edition,
    inputDigest: path.basename(plan.record, '.json'),
    videoId: video.id,
    url: 'https://www.youtube.com/watch?v=' + video.id,
    channelId: video.snippet.channelId,
    asked: plan.asked,
    privacy: video.status.privacyStatus,
    thumbnail: false,
    published: new Date().toISOString()
  };
  const keep = () => {
    fs.mkdirSync(path.dirname(plan.record), { recursive: true });
    fs.writeFileSync(plan.record, JSON.stringify(checked('publication', record, plan.record), null, 2) + '\n');
  };
  keep();
  progress('Uploaded ' + record.url + ' (' + record.privacy + ')');
  if (plan.thumbnail) {
    try {
      await answer(
        await fetch(Y.thumbnails + '?uploadType=media&videoId=' + video.id, {
          method: 'POST',
          headers: { authorization: 'Bearer ' + token, 'content-type': 'image/jpeg' },
          body: fs.readFileSync(plan.thumbnail)
        }),
        'youtube-thumbnail',
        'YouTube thumbnail'
      );
      record.thumbnail = true;
      keep();
    } catch (error) {
      progress(error.message + ' The video is up; set the thumbnail in YouTube Studio or allow custom thumbnails on the channel.');
    }
  }
  if (plan.captions) {
    const boundary = 'sfx' + randomBytes(12).toString('hex');
    const meta = { snippet: { videoId: video.id, language: plan.language, name: plan.captionTrack, isDraft: false } };
    try {
      const caption = await answer(
        await fetch(Y.captions + '?uploadType=multipart&part=snippet', {
          method: 'POST',
          headers: { authorization: 'Bearer ' + token, 'content-type': 'multipart/related; boundary=' + boundary },
          body: Buffer.concat([
            Buffer.from('--' + boundary + '\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n'),
            Buffer.from('--' + boundary + '\r\ncontent-type: application/octet-stream\r\n\r\n'),
            fs.readFileSync(plan.captions),
            Buffer.from('\r\n--' + boundary + '--\r\n')
          ])
        }),
        'youtube-caption',
        'YouTube captions'
      );
      record.captionId = caption.id;
      keep();
    } catch (error) {
      progress(error.message + ' The video is up; add the .srt in YouTube Studio.');
    }
  }
  return record;
}
