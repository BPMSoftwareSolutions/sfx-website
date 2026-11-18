# Admin identity

Editors sign in to the lead inbox (`/admin`) and the content-management interface (`/admin/content`) with their **SideFX identity**, through the declared SideFX API (sfx-api). The identity database decides who someone is; the website decides only what its own admin surfaces let them do. The shared admin password becomes a break-glass way in.

Plan and decisions: [sfx-api-integration-plan.md](sfx-api-integration-plan.md) (invariants H1–H12, decisions HD1–HD10). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md). Checks: [testing.md](testing.md) (G1, G3, G11–G13).

**Off until it is configured.** Identity sign-in is enabled exactly when `SFX_API_ORIGIN` is set. Until then admin uses HTTP Basic with `ADMIN_PASSWORD`, exactly as before, and the site sets no cookies. Production depends on `sfx-api-test`, the only API host (HD2, accepted 2026-11-11: an outage leaves the public site untouched and admin reachable by break-glass), and the privacy page names the admin session cookie (HD3). See [One-time setup](#one-time-setup).

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The API client (named operations only, validated requests and answers, no redirects, timeouts, size cap, retries only for retryable reads, value-free logs); the seal (AES-256-GCM); the session (unseal, validate, recheck, reseal, clear); the gate (one lockout, roles); the sign-in order | `src/sfx-api/`, `src/lib/seal.js`, `src/server/session.js`, `src/server/admin-auth.js`, `src/server/sign-in.js`, `src/server/viewer.js` |
| 1 Contracts | API requests and answers (`external/sfx-api/*`), the client and session policy (`policy/sfx-api`), the access policy (`policy/access`), the sealed session (`identity/session`), the posts (`identity/input/*`), the return path (`query/signin`), the view data (`identity/view`), the recorded actor (`identity/actor`), the copy (`content/identity`) | `contracts/` |
| 2 Variability | Who may edit, and what (until the API projects grants, upstream request U3); the sign-in copy | `src/policy/access.json`, `src/content/identity.json` |

The browser never talks to the API (H2): the website calls it server to server, so the CSP is unchanged. Only `src/sfx-api/` imports the API's contracts, and only the composition root imports `src/sfx-api/` (G1): no other module can call the API.

## How people sign in

Every page's header has a **Sign in** link, next to Get started, whenever admin has a way in. It leads to the sign-in page, a normal page of the site with a **Forgot your password?** link (to Contact: the API offers no reset) and **Don't have an account? Get started** (accounts are set up with the team). After signing in you land where you were going. Without a return path you land on your admin page: the [workbench](workbench.md) (`/admin/workbench`) when your roles include it, otherwise the editor, or the lead inbox. A break-glass viewer lands on the editor: it holds every role, but has no SideFX session to run an objective with. Opening the sign-in page while signed in takes you straight there; opening `/admin`, `/admin/content` or `/admin/workbench` without a session takes you to sign-in and back afterwards.

**The design** is [designs/sign-in-experience/index.html](../designs/sign-in-experience/index.html): every step and every sign-in message on the real screens, at desktop and phone width (open it in a browser). Its steps and copy are `walkthrough.json` and its layout `page.html`; `npm run design:sign-in` re-renders the screens from the current code, so a change to sign-in shows up as a diff in `screens.json`.

The link is decided by configuration, never by session (`page-context` `signIn`), so it is the same for every visitor: public pages never show who is signed in (H6, G13). While SideFX sign-in is disabled but `ADMIN_PASSWORD` is set, the link is still there and `/admin/sign-in` hands over (303) to `/admin`, whose Basic challenge is the way in, as before. With neither set there is no admin, so there is no link.

## Endpoints

All under `/admin` (`src/policy/endpoints.json`, contract `policy/endpoints` v4), so the crawler rule covers them and no public route ever needs a session (H11). While identity sign-in is disabled, a GET of `/admin/sign-in` hands over to the Basic challenge (404 without `ADMIN_PASSWORD`) and everything else answers 404.

| Path | What |
|---|---|
| `/admin/sign-in` | GET: the sign-in page (`?return=` an admin path, `?notice=` a disposition). POST, in order: same-origin → content type → body limit (`signIn.maxBodyBytes`) → the shared admin lockout → the signed form token → `identity/input/signin` → the API sign-in (with the visitor's address as `X-Client-IP`) → the access policy → seal the session → 303 to the return path |
| `/admin/sign-out` | POST: same-origin → content type → body limit → a token bound to the viewer → `identity/input/signout` → clear the cookie, revoke at the API → 303 to sign-in with `signed-out`, or `revocation-unconfirmed` when the API couldn't confirm it (H10) |
| `/admin/break-glass` | GET, only while `ADMIN_PASSWORD` is set: the Basic challenge, then a break-glass session and 303 to the return path (HD6) |

Signing in over a live identity session revokes the old one first. A principal the access policy doesn't admit has its new API session revoked at once. Rejected credentials count toward the same lockout as Basic failures. The identifier is kept after a refusal; the password is never rendered again (H5). The sign-in form token has no minimum fill time, unlike the lead forms: a password manager submits within a second, and the lockout already damps guessing.

## The gate

`src/server/admin-auth.js` answers one question for every admin request: which viewer is this, and may they use this surface? The lead inbox needs role `leads`; the editor needs `content`; the workbench needs `workbench` (`policy/access` v2).

| Request carries | Identity disabled | Identity enabled |
|---|---|---|
| Valid Basic credentials | the Basic viewer (all roles) | the Basic viewer (all roles); the challenge is only ever sent at `/admin/break-glass` |
| A valid session cookie | n/a | its viewer: an identity viewer's name and roles come from `src/policy/access.json` |
| Neither | 401 Basic challenge | 303 to sign-in with the path asked for |
| A viewer without the surface's role | n/a | 403 |
| An identity session due for a recheck the API can't answer | n/a | 503, never trusted (H9) |

Every admin and editor page shows the viewer ("Signed in as …") and, when the viewer holds a session, a sign-out button (`src/views/admin/viewer.js`). Content written by an identity viewer records `{principalId, name}` as its actor (`updatedBy`, and `by` on revisions); a Basic viewer is recorded by user name, exactly as before (`identity/actor`). Log lines name an identity actor by principal id only.

## The session

One cookie, `__Host-sfx-web-session`, with `Path=/; Max-Age; HttpOnly; Secure; SameSite=Strict`. Every attribute is `const` in `policy/sfx-api`, and `observed/response-headers` v3 allows `Set-Cookie` only on admin responses with exactly these attributes: visitors never get a cookie (H6).

Its value is sealed with `SESSION_KEY` (AES-256-GCM, `src/lib/seal.js`): the browser can't read or change it, and a stolen copy is a website admin session, never an API session. After unsealing it is validated against `identity/session`. Two kinds:

- **identity**: carries the API bearer. When it is older than `session.recheckSeconds` (120 s), or `writeRecheckSeconds` (30 s) for a POST, the website rechecks it with the API and reseals it. An ended session clears the cookie and sends the editor to sign-in with `notice=ended`. It lives until the API's expiry or `maxAgeSeconds` (12 h), whichever is sooner.
- **basic**: issued by the break-glass route. No API credential and no recheck; refused once `ADMIN_PASSWORD` is unset or `ADMIN_USER` changes.

A tampered, foreign-key, expired or contract-violating cookie is refused and cleared. Two cookies of the same name are refused rather than guessed between. Public pages never read the cookie (G13).

**The bearer is also how a capture reads the estate.** Capturing an estate reading in `/admin/content` reads the SideFX API with the editor's own bearer, taken from their sealed session on the server; it never reaches a page, a URL or a log. A break-glass session carries no bearer, so it can't capture ([estate-readings.md](estate-readings.md)).

**The trade-off of a stateless session (HD4).** The website keeps no session store, so it learns that an API session ended only at the next recheck. A copy of a signed-out cookie therefore works for at most 30 s for writes and 120 s for reads, then is refused (verified end to end, 2026-11-11). The editor's own browser deletes the cookie at sign-out. Rotating `SESSION_KEY` ends every session at once.

## Outcomes

Every sign-in outcome has its own message (`src/content/identity.json`, contract `content/identity`; the dispositions are `identity/defs` `disposition`).

| API answer | Disposition |
|---|---|
| 200 `AUTHENTICATED`, principal in the access policy | signed in |
| 200, principal not in the access policy | `not-admitted` (the new session is revoked) |
| 400 `LOGIN_INPUT_INVALID`, or input the contract refuses (nothing sent) | `input-invalid` |
| 401 `AUTHENTICATION_REJECTED` | `rejected` (one message for an unknown identifier and a wrong password) |
| 429 `THROTTLED` | `throttled` |
| 503, a 502 that isn't JSON, a timeout, a network failure, an answer that violates its contract | `unavailable` |

## Health

`/healthz/ready` reports `identity: {kind, last}`: `sfx-api` or `disabled`, and the outcome of the client's last call (`ok`, `unavailable`, `unknown`). It is read from the client, never a live probe, and it **never changes `status`** (H7): an API outage can't stall a website deploy. Public pages never call the API, so an API outage leaves the public site untouched (G12).

## One-time setup

Done once, directly in Azure, and recorded here. The deployment gains no step and no check for it ([deploy.md](deploy.md#what-changes-the-deployment)). **Prerequisite:** the code with the updated privacy text is live in production.

1. **The access list.** Find your principal id: `sfx-api whoami --json` (the installed CLI), or `GET https://sfx-api-test.azurewebsites.net/sfx/v1/session` with your bearer. Add an entry to `src/policy/access.json` (`principalId` in lower case, `name`, `roles`), commit and deploy. An empty list admits nobody. The owner's entry was added 2026-11-11.
2. **The app settings** (production slot). `SESSION_KEY` is 32 random bytes as base64, kept as an app setting like `FORM_SECRET` and `ADMIN_PASSWORD`. Changing an app setting restarts the app; `-o none` keeps the other settings, and the key, out of the output:
   ```powershell
   $key = node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   az webapp config appsettings set -g sidefx_group -n sidefx --settings "SFX_API_ORIGIN=https://sfx-api-test.azurewebsites.net" "SESSION_KEY=$key" -o none
   ```
3. **Verify.** Sign in at `https://www.sidefx.io/admin/sign-in`, save a draft, and check that its revision records your principal. `/healthz/ready` then reports `identity.kind: sfx-api`.

Rotating the key: set `SESSION_KEY_PREVIOUS` to the old value and `SESSION_KEY` to a new one; sessions sealed with the old key are still read and resealed with the new one. Remove `SESSION_KEY_PREVIOUS` after `maxAgeSeconds`.

Unsetting `SFX_API_ORIGIN` turns identity sign-in off again: admin is Basic only, and no cookie is set.

## Run locally

`node scripts/proof/local.mjs` signs you in this way against the API production uses, with a session key made for that run, and also reaches the estate database ([sdlc.md](sdlc.md)). By hand:

```powershell
$env:ADMIN_PASSWORD = 'change-me'
$env:SFX_API_ORIGIN = 'https://sfx-api-test.azurewebsites.net'
$env:SESSION_KEY = node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
node server.js   # then open http://localhost:3000/admin/sign-in
```

The cookie is `Secure`, so browsers keep it only over https or on `localhost`. To sign in locally, your principal id must be in `src/policy/access.json`; don't commit a local entry. The tests use a fake API instead (`test/helpers/sfx-api-fake.js`).

## Known gaps

- The API projects no display name or grants, so names and roles come from `src/policy/access.json`, and changing an editor needs a commit and deploy until upstream request U3 lands.
- The success shapes of sign-in, session read and sign-out are from sfx-api's sources and sfx-platform's client as read on 2026-11-11, not yet observed with a real account (plan I0.1).
- Whether App Service rewrites `X-Client-IP` on the way to the API, which decides whether the API's throttle keys on the visitor or on the website (U4), is unverified.
- `sfx-api-test` is the only API host (U1); its sign-in has had outages, which `unavailable` and break-glass cover.
