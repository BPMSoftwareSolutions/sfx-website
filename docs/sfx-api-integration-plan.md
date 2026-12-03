# SideFX API integration

**Implementation plan**

**Status:** Phase 0 is built (the API client, its contracts and the fake API), except the part of I0.1 that needs an account. Phase 1 is built and live in production since `6c6863d` (2026-11-11): everything except the owner's first sign-in there (I1.8) and two next-round items (I1.10, I1.11). Phase 2 is built and verified against the fake API (2026-11-11): an editor captures the number of declared capabilities in `/admin/content`, and `/product` renders the latest stored reading with its provenance; the first real capture is the owner's. How it works: [identity.md](identity.md), [estate-readings.md](estate-readings.md).
**Created:** 2026-11-11. **Owner:** Sidney Jones.
**Sources, as read on 2026-11-11:**
- `C:\lab\repos\sfx-api` at `f97bd66`: the README, `features/`, `sej/` and the host bundle `authorities/host-bundle/`. The working tree also held uncommitted edits to the bundle; section 2.1 says where a fact comes only from them.
- sfx-platform at `9b89d2c`: its product contract (v1.7, effective 2026-11-08), its browser gateway and its shared API client. Provenance only: what they showed is restated here, and none of them governs this plan.
- This repository at `318eb1a`.

This plan restates every fact it relies on, so later work doesn't have to research the other repositories again. Item I0.1 re-verifies those facts against the live API before anything depends on them.

**Rules:** the [README architecture rules](../README.md#architecture-rules) and [architecture.md](architecture.md) apply to every item, as revised in `823b898` (2026-11-11). That includes its deployment rule: one-time setup is done directly in Azure (until the cutover to Google Cloud, decided 2026-11-30) and recorded in the feature's doc, and the deployment gains no step and no check for it ([deploy.md](deploy.md#what-changes-the-deployment)). Section 10 says how to keep this plan current.

---

## 1. Goal

Let the website use what the SideFX estate and identity databases know, through the declared SideFX API (sfx-api), without weakening any invariant the site already has.

Two uses, in order:
1. **Identity.** Editors sign in to `/admin` and `/admin/content` with their SideFX identity instead of a shared Basic-auth password. Revisions record the real principal.
2. **Estate.** Product facts on public pages, such as the number of declared capabilities, carry evidence read from the estate. An editor captures each fact as a stored reading, with provenance. The site never fetches it while rendering a page.

**The governing rule is API only, with a stable Host boundary (H1, strengthened 2026-11-14).** The website reaches estate and identity data only through established API operations. Neither it nor anything it deploys holds a database client, connection string, database credential or data-access library. New business reads and behavior are capabilities declared in the estate and invoked through existing authorized admission/output/evidence operations; they are not requests for new sfx-api endpoints. It does not reach around or expand the Host boundary. The original 2026-11-11 API-only rule left that expansion loophole; [the foundation boundary](sfx-api-foundation-boundary.md) closes it. The estate can read its authorized identity data and providers; the website cannot connect to their databases. sfx-dal remains legacy debt; nothing takes a new dependency on it.

**Not in scope** (section 8, Phase 3, keeps each option open):
- visitor accounts;
- live estate views on public pages;
- the API's content-publication channel.

---

## 2. Research findings

### 2.1 The API (sfx-api)

| Fact | Source |
|---|---|
| The declared API is served at `https://sfx-api-test.azurewebsites.net/sfx/v1`. **It is the only host.** There is no production API host. sfx-platform's staging browser, desktop and CLI all use it | sfx-api README; product contract ("remote on Azure staging") |
| Behavior is declared in the estate database and resolved by the kernel at request time. **A declaration is live at once, with no image rebuild or redeploy.** Response shapes can therefore change without any release the website can see | sfx-api README; `docs/finish estate-native sign-in…md` |
| **Sign-in:** `POST /sfx/v1/session` with the JSON body `{identifier, password}`. The identifier must match `^(?=.*\S)[^\x00-\x1F\x7F]{1,254}$` and the password `^[^\x00]{1,1024}$`. The edge maps the body to the internal login `{realm: "sfx-ide-local", identifier, sourceKey}`. Contract the HTTP edge, not the internal capability input | bundle `serve-http-request.json`; `features/open-api-session.feature` |
| Sign-in answers 200 `{status: "AUTHENTICATED", tokenType: "Bearer", token, sessionId, principalId, expiresAt}`. The token is base64 of 32 bytes (`^[A-Za-z0-9+/]{43}=$`). Refusals: 400 `{status: "LOGIN_INPUT_INVALID"}`, 401 `AUTHENTICATION_REJECTED`, 429 `THROTTLED`, 503 `IDENTITY_UNAVAILABLE` | `features/serve-http-request.feature`; bundle; sfx-platform's browser gateway as read on 2026-11-11 |
| **Session read:** `GET /sfx/v1/session` answers `{status: "READ", kind, principalId, sessionId, sessionExpiresAt}`. A missing, unknown, expired or revoked session answers 401 `CALLER_REQUIRED`. **No display name, email, role or grant is projected** | `sej/read-api-session.sej.json`; README, Verified |
| **Sign-out:** `POST /sfx/v1/session/logout` revokes the session. The answer carries `REVOKED` | `features/revoke-api-session.feature`; `gateway.mjs` |
| **Carriers:** `Authorization: Bearer <token>`, or the `__Host-sfx-session` cookie. A write carried by the cookie is admitted only same-origin with a JSON body. **"Bearer callers are not affected"** | bundle interface, `callers.user` |
| **Machine callers have no carrier** (EV-014). The legacy machine token is retired. A server can read only as a signed-in user, or anonymously where an operation admits `anonymous` | README; `docs/legacy-api-comparison-2026-10-31.md` |
| Two refusal shapes. Sign-in answers `{status: CODE}`. Dispatched operations answer `{error: {code, message}}`: 404 for `*_NOT_FOUND`, 409 for `*_SNAPSHOT_CHANGED` and `*_NAMESPACE_REQUIRED`, 422 otherwise. When a kernel fails, App Service's front end answers **502 with a body that isn't JSON**. **Observed 2026-11-11 (I0.1):** 400 `{"status":"LOGIN_INPUT_INVALID"}` for `{}` and for a body that isn't JSON; 401 `{"status":"AUTHENTICATION_REJECTED"}` for an unknown identifier; 401 `{"error":{"code":"CALLER_REQUIRED"}}` with **no `message`** for a session read or sign-out without a caller or with an unknown bearer; 404 `{"error":{"code":"OPERATION_NOT_DECLARED"}}`. Server-to-client time 0.3–1.9 s | `sej/compose-api-response.sej.json`; README, The host; probes of `sfx-api-test` |
| Every answer carries `Cache-Control: no-store` and `Connection: close` | README, The ingress |
| **Capacity and latency:** one or two resident request kernels on a shared 4 GB plan. Warm server time is at most 0.88 s at p50 and 3.35 s at p95 (an SLO). A cold kernel takes 5 to 6 s. A request waits at most 30 s for a free kernel. A refused sign-in takes about 0.47 s | `features/serve-http-request.feature`; README |
| **Reliability record:** a cold start was down for about 50 s (2026-11-03). Sign-in answered 503 while every other probe passed (2026-11-05), because a stale bundle document was re-listed. sfx-api's own conclusion: "Every deploy should probe sign-in." | `docs/signin-outage-2026-11-05.md`; README, Deploying |
| **Throttling** keys on the client source: `X-Client-IP`, else the first `X-Forwarded-For` entry. Sign-ins proxied by the website could all share the website's outbound address | bundle `serve-http-request.json` (`sourceKey`); README, The ingress |
| **Estate reads** need a caller (`machine` or `user`): `GET /sfx/v1/estate-execution/{scopes,topology,activity,coverage,provenance,revision}` and `GET /sfx/v1/circuits`. Topology is about 110 KB and provenance about 160 KB. The circuit catalog listed 730 capabilities. **Corrected 2026-11-11 (sources, for Phase 2):** without a caller every estate read answers 401 `{"error":{"code":"CALLER_REQUIRED"}}`, and only a user caller has a carrier (EV-014). `GET /sfx/v1/circuits` (operation `read-circuit-catalog`, capability `list-capabilities`, input `{}`) answers a **bare array** at the root, one element per capability across every namespace (`sidefx:capabilities` and `sidefx:platform-capabilities`), sorted by `capabilityId`, with no count member and no paging. Each element always carries `capabilityId`, `namespaceId`, `declaredRootCount`, `scenarioCount` and `circuitAvailable`; `userStory` is a string holding JSON; null members are left out. 730 was the README's count on 2026-10-30; 740 on 2026-10-31, about 0.6 MB. An empty estate may answer `null`. Topology's `/summary/capabilityTotal` states the same count, with a 500-row page | README, The frontdoor; sfx-api `f97bd66` operation `read-circuit-catalog`; sfx-platform's shared API client as read on 2026-11-11; a catalog recorded in sfx-embody (2026-09-30) |
| **The content-publication API** (`/sfx/v1/content/*` and anonymous `/sfx/v1/published-content/{targetId}/{path}`) exists **only as uncommitted edits** in sfx-api's working tree. The committed bundle has none of it, and its scenarios are `@status:unchecked` | `features/content-publication.feature`; `git show HEAD:` of the bundle |
| **Enrollment is administrator-assisted.** No self-service account creation is projected | sfx-platform's dated record of the website home's enrollment, as read on 2026-11-11 |

### 2.2 Another client of the API (recorded 2026-11-11)

sfx-platform's browser gateway, as read at `9b89d2c` on 2026-11-11 (169 lines), was the closest analogue to this site: a Node server that owns the browser session and calls the API. What it showed is recorded here, so nothing needs to read it again. It showed what works. It also did several things this repository's rules forbid.

**Take:**
- **Server-side mediation.** The browser never calls the API. The server holds the credential.
- Check that a sign-in answer's ids and expiry are well formed and in the future before trusting it.
- Revoke the previous API session when someone signs in again on top of it.
- Sign-out always clears locally and reports honestly: the gateway answers `REVOCATION_UNCONFIRMED` rather than claiming a revocation it can't confirm.
- Fetch with `redirect: 'error'`, so a credential never follows a redirect. Abort the upstream call when the client disconnects. Time out every call (the CLI uses 15 s).
- Diagnostics carry the route, status, timing and a normalized code. They never carry headers, bodies, credentials or upstream exception text.
- `__Host-` cookie, `HttpOnly; Secure; SameSite=Strict; Path=/`.

**Don't take:**

| Gateway pattern | Why not here | Instead |
|---|---|---|
| `export const apiOrigin = 'https://sfx-api-test…'` in code | The origin varies by environment, and a literal can't be validated | `SFX_API_ORIGIN` in `env` v3 (https required in production) |
| Cookie attributes, body limits (16384, 16 MiB), CSP string and regexes inline | Rule 4: no policy literals in code | `src/policy/sfx-api.json` with its contract; invariants as `const` |
| `publicIdentity()` and the `bearer` regex check API answers by hand | A hand-written check is variability that drifts (architecture, section 7) | Generated validators from `contracts/external/sfx-api/*` |
| The raw API bearer is the browser's cookie value, and is forwarded to the API as a cookie | A stolen cookie is then a full API session, able to admit runs and author capabilities. Forwarding it as a cookie also subjects writes to the API's same-origin rule | A **sealed** cookie the browser can't use against the API (section 4.4). Server to server, the website sends `Authorization: Bearer` |
| `/workspace/*` is a generic pass-through, streaming upstream status, headers and body to the browser | No contract on what crosses. Every API operation becomes a website operation | Named operations only, each with request and response contracts (H3) |
| Every failure maps to 502 `UPSTREAM_UNAVAILABLE` | Editors can't tell "wrong password" from "down", and nothing is typed | A contracted disposition set with copy for each (section 4.5) |
| Every protected HTML page re-reads the session from the API | At 0.88 to 3.35 s per call on one or two kernels, the editor would wait on each page | A recheck interval with a schema-bounded maximum (H9) |
| Routing, auth, CSP, static files and downloads in one file | Mixed rings | The existing ring separation: lib, server and the composition root |
| A fixture identity service for local review | Acceptable only as a test fake | `test/helpers/sfx-api-fake.js`. The env contract refuses any fake origin in production |

### 2.3 This website: what the integration touches

| Today | Where | Consequence |
|---|---|---|
| **"This website does not use cookies."** | `src/content/pages/privacy.json` line 46 | Any session cookie changes a published legal promise. That needs the owner and counsel (HD3) |
| No response sets a cookie. "The privacy policy promises this" | `contracts/observed/response-headers.schema.json` v2 | A contract bump with scoped rules |
| The server reads only declared headers, and `cookie` isn't one | `contracts/request/headers.schema.json` v1 | A contract bump: one cookie name, bounded |
| The deploy waits until `/healthz/ready` reports `status: ok` | `scripts/deploy-container.ps1` lines 349–366 | An API outage must never change readiness `status`, or website deploys stall (H7) |
| Delivery files may name only contracted settings, and only `.env.example` must document every variable. The CMS's `AZURE_STORAGE_BLOB_ENDPOINT` appears in no delivery file: it was set once, directly in Azure | `contracts/env-settings.schema.json` v2; [deploy.md](deploy.md#what-changes-the-deployment) | New settings go into `env` and `.env.example`. The Dockerfile, deploy script, Bicep and CI don't change. Their one-time setup is recorded in the feature's doc |
| The editor post order is Ring 0: same-origin → content type → body limit → signed token → input contract | [architecture.md](architecture.md) section 3, classification | Sign-in and sign-out follow it (section 4.3) |
| `/admin` and `/admin/content` share one Basic-auth gate with a shared lockout | `src/server/admin-auth.js`; `policy/http` `admin.authFailures` | Keep one gate. Identity becomes a second authenticator of that gate |
| The CMS `actor` is a string, "the admin user name" | `contracts/cms/defs.schema.json` v1, referenced by article, author, category, media, revision, settings and video | A `defs` bump cascades to every contract that references it (I1.6) |
| The method can be learned without signing up (M1) | [mission-plan.md](mission-plan.md) | No public route may ever require a session (H11) |
| No runtime dependencies | README | Node's built-in `fetch` and `crypto` cover everything here |

---

## 3. Invariants

Each invariant is enforced by a schema constraint where a schema can state it, and otherwise by structure or a Ring 0 guard (section 7). Guards need the owner's approval before they are written.

| ID | Invariant | Enforced by |
|---|---|---|
| **H1** | **API only; Host boundary stable.** The website uses established sfx-api operations. New estate, identity-data and provider reads are declared estate capabilities through those operations. No consumer-invented operation or fake-only future endpoint is allowed. The website holds no database client, connection string, database credential or data-access library | `architecture/sfx-api-boundary` independently validates shipped, permitted and exercised operation surfaces. The `env` contract has no database setting, and the image has no packages. G1 isolates the API client |
| **H2** | **The browser never talks to the API.** Every call is server to server, so the CSP and the browser's origin set don't change | `policy/http` names no API origin, and the API origin never appears in a page (G2 crawl, G11). Restated on 2026-11-12: `policy/http` v2 adds two response classes for the workbench review and no origin ([gcp-integration-plan.md](gcp-integration-plan.md) section 5.1) |
| **H3** | **No generic proxy.** The website calls only the operations named in `src/policy/sfx-api.json`. Each has a request contract and a response contract. Upstream headers and bodies never reach a response unvalidated | `policy/sfx-api`: the operation ids are a closed enum, and method and path are `const` per id. The client exposes one function per operation |
| **H4** | **Every answer is validated.** An answer that violates its contract counts as *unavailable*. It is never partly used | Generated validators (`src/generated/validators/sfx-api-*.js`) |
| **H5** | **Credential containment.** The password is sent once and never stored, logged or rendered again. The API bearer exists only server-side and inside the sealed cookie. It never appears in a page, a URL, a log, an error or a response header | `observed/log-record` v2 has no field that could hold one. Guard G11 |
| **H6** | **Public pages neither depend on the API nor vary by session.** No public page calls the API while rendering. A public page renders identically with or without a session cookie. Only the session surface reads the cookie | Estate facts reach pages only as stored readings (H12). `request/headers` v2 limits where the cookie is read. Guard G13 |
| **H7** | **Outage isolation.** If the API is down, slow or answering garbage, the public site is unaffected, readiness `status` is unchanged and website deploys proceed. The session surface fails closed with a named message | `health-ready` v3 reports the identity state in a separate, informational field. Guard G12 |
| **H8** | **Identity decides who; the website decides what.** Authentication is the identity database's, through the API. Authorization for the website's own surfaces comes from contracted data, never from fields a client supplies | `policy/access` (now) or a grants projection (U3). A principal with no entry is refused |
| **H9** | **Bounded revocation.** A revoked or expired session stops working on the website within `session.recheckSeconds`. A write needs a verification no older than `session.writeRecheckSeconds` | Both are bounded in `policy/sfx-api` (schema maximum, `$comment` with the reason) |
| **H10** | **Sign-out is honest.** It always clears the local session, and reports remote revocation as confirmed or unconfirmed, never as a false success | The disposition enum in the sign-out copy contract |
| **H11** | **No public route requires a session** (mission M1). The session surface is exactly the admin URL space | `policy/endpoints` v3: the sign-in and sign-out paths must sit under `admin`. The route contract has no session field |
| **H12** | **Estate facts carry provenance.** A value from the estate appears on a page only as a stored, contracted reading: the operation, when it was observed, a digest of the answer and who captured it | `cms/estate-reading` v1 and `content/evidence` (Phase 2) |

---

## 4. Target design

### 4.1 Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The transport client (timeouts, retry rule, byte cap, validation, typed outcomes, no credential in logs); the seal primitive (AEAD); the session gate and recheck; the sign-in order (the editor post order with the admin lockout added, section 4.3); outage isolation | `src/sfx-api/client.js`, `src/sfx-api/identity.js`, `src/lib/seal.js`, `src/server/session.js`, `src/server/sign-in.js`, `src/server/admin-auth.js` |
| 1 Contracts | External request and response contracts, the policy contract, `env` v3, request and response headers, page context, sign-in input and query, the sealed-session payload, the actor, health, log records, and later estate readings | `contracts/external/sfx-api/`, `contracts/policy/`, `contracts/identity/`, and the bumps in section 5 |
| 2 Variability | Sign-in copy and messages; who may edit (until U3); which readings exist and where they appear | `src/content/cms-admin.json`, `src/content/messages.json`, `src/policy/access.json`, the content store |

### 4.2 Components and dependency direction

```mermaid
flowchart LR
  subgraph browser[Browser]
    visitor[Visitor]
    editor[Editor]
  end
  subgraph site["sfx-website (www.sidefx.io)"]
    public["Public pages<br/>never call the API (H6)"]
    surface["Session surface<br/>/admin/** only (H11)"]
    session["server/session.js<br/>sealed cookie, recheck (H9)"]
    client["sfx-api/client.js<br/>named operations, validated (H3, H4)"]
    store[("Content store<br/>estate readings (H12)")]
  end
  subgraph api["API host: sfx-api"]
    ops["/sfx/v1"]
  end
  idb[(Identity database)]
  edb[(Estate database)]
  visitor --> public
  editor --> surface --> session --> client --> ops
  surface -- "capture a reading" --> client
  surface -- "validated reading" --> store
  public -- "stored readings only" --> store
  ops --> idb
  ops --> edb
```

- `src/sfx-api/` is a new Ring 0 package. The composition root (`src/app.js`) creates the client and injects it, with its policy, as it does with the stores.
- **Dependency rule (an extension of G1):** `src/sfx-api/**` never reaches `content/`, `views/`, `server/` or `policy/`. Policy is injected, so the client can be exercised with any contract-valid policy. Only `src/sfx-api/**` may call `fetch` against the API origin.

### 4.3 Sign-in

```mermaid
sequenceDiagram
  participant E as Editor
  participant W as Website
  participant A as sfx-api
  E->>W: GET /admin/sign-in?return=…
  W-->>E: form (signed form token; return path checked against query contract)
  E->>W: POST identifier, password, token
  Note over W: same-origin → content type → size → rate limit (shared admin lockout) → token → input contract
  W->>A: POST /sfx/v1/session {identifier, password} (request contract)
  A-->>W: 200 AUTHENTICATED {token, sessionId, principalId, expiresAt} (response contract)
  Note over W: authorize the principal (policy/access). Not admitted → revoke at the API, refuse
  W-->>E: 303 to return path + Set-Cookie: sealed {token, sessionId, principalId, expiresAt, verifiedAt}
  E->>W: GET /admin/content
  Note over W: unseal → validate payload → if verifiedAt is older than recheckSeconds:
  W->>A: GET /sfx/v1/session (Authorization: Bearer)
  A-->>W: READ {kind: user, principalId, sessionId, sessionExpiresAt}
  Note over W: ids must match → re-seal with a new verifiedAt. 401 → clear the cookie, redirect to sign-in
```

**The order** is the editor post order (architecture.md, section 3), with two differences, because sign-in comes before authentication:
- The admin lockout runs before the token check, as the rate limit does in the lead-form pipeline.
- The token is a signed form token with no viewer to bind it to. As built it has no minimum fill time, unlike the lead forms: a password manager submits within a second, and the lockout already damps guessing (decision log, 2026-11-11).

Sign-out is an ordinary editor post.

**Signing in over an existing session** revokes the old API session first, as the platform does. **Sign-out** (POST, same pipeline) clears the cookie, calls logout with the bearer, and reports `REVOKED` or `REVOCATION_UNCONFIRMED`.

### 4.4 The sealed session

- **The cookie** holds AES-256-GCM ciphertext (Node's `crypto`, no package) of the payload `{v, token, sessionId, principalId, expiresAt, verifiedAt}`. It is named with the `__Host-` prefix and has `HttpOnly; Secure; SameSite=Strict; Path=/`. `Max-Age` is the API's expiry, capped by policy. The name pattern and the attributes are `const` in `policy/sfx-api`.
- **The payload is a boundary.** It is browser-held data read back. After unsealing, it is validated against `contracts/identity/session.schema.json` by a generated validator, as stored records are on read-back.
- **The key** is `SESSION_KEY` (base64, 32 bytes). It is an app setting, kept like `FORM_SECRET` and `ADMIN_PASSWORD`. A key id in the sealed value allows rotation: `SESSION_KEY_PREVIOUS` decrypts only. Losing the key signs every editor out, and nothing else.
- **Why sealed** (HD4): a leaked cookie works only against the website's editor surface. It is not a general API session that can admit runs or author capabilities. The website still needs no server-side session store, because the cookie carries its own state.

### 4.5 Outcomes and dispositions

The client turns every API answer into one typed outcome. The sign-in copy contract must cover every disposition: a generated fieldset, as form copy is checked today.

| API answer | Disposition | The editor sees | Logged (`log-record` v2) |
|---|---|---|---|
| 200 `AUTHENTICATED`, contract-valid, principal admitted | `signed-in` | the return page | operation, status, duration, principal id |
| 200, principal not in `policy/access` | `not-admitted` (the session is revoked at once) | "This account has no editor access." | principal id |
| 400 `LOGIN_INPUT_INVALID` | `input-invalid` | field message; identifier kept, password cleared | code |
| 401 `AUTHENTICATION_REJECTED` | `rejected` | one message for an unknown identifier and a wrong password (no account enumeration) | code |
| 429 `THROTTLED` | `throttled` | try again later | code |
| 503 `IDENTITY_UNAVAILABLE`, 502 without JSON, timeout, network error, contract violation | `unavailable` | "Sign-in is unavailable"; the break-glass route if HD6 keeps one | code or kind, contract error *paths* only |
| Recheck: 401 `CALLER_REQUIRED`, or the ids don't match | `ended` | redirect to sign-in | code |
| Recheck: unavailable, verification still within bound | continue | — | kind |
| Recheck: unavailable, bound exceeded | `unavailable` (fail closed) | as above | kind |

**Retries:** only idempotent reads (`GET`), only on 502, 503 or 504, network errors and timeouts, within the policy's delays. **A `POST` is never retried.** A repeated sign-in risks the throttle, and a repeated logout is pointless. The schema states this: `if method is POST then retry is const false`.

### 4.6 Estate readings (Phase 2)

- **A reading kind** is data in `src/policy/estate-readings.json`. It names a policy operation, its input and a **projection** from a closed set: the length of the array at a JSON pointer, or the value at a pointer. A new kind is a data edit. A new projection is a schema change.
- **Capture** is an editor action in `/admin/content`. It runs with the editor's own session, so there is no machine credential (EV-014 is moot). The service:
  1. validates the answer against its external contract;
  2. computes the projection;
  3. stores a `cms/estate-reading` document: kind, value, observed time, the SHA-256 of the answer bytes, the operation, the API origin and the capturing actor.
  
  Revisions work as for every collection.
- **Rendering:** a stat or claim cites a reading through `content/evidence`, new kind `estate-reading`. The renderer shows "Observed in the SideFX estate, <date>" generically, so a reading changing is a data edit (architecture rule 9).
- **Provenance vocabulary:** a reading carries `digest` and `observedAt`, the pair that sfx-platform's `ui-claim.v1` source kind `reader-observation` required when read on 2026-11-11. The contract `cms/estate-reading` v1 is this site's own; it follows no other project's vocabulary.

---

## 5. Contract changes

Every row is registered in `contracts/manifest.json` and `contracts/boundaries.json`, with examples recorded in I0.1. Versions are what the bump would publish today; the gate (`compat.mjs`) decides.

| Contract | New or bump | What it pins | Enforced by | Item |
|---|---|---|---|---|
| `external/sfx-api/session-open-request` | new v1 | The body we send: `{identifier, password}` with the API's own patterns, `additionalProperties: false` | runtime-validator (before sending) | I0.2 |
| `external/sfx-api/session-opened` | new v1 | `status` `const` AUTHENTICATED, `tokenType` `const` Bearer, the token pattern, uuid ids, date-time expiry | runtime-validator, observed | I0.2 |
| `external/sfx-api/session-read`, `session-revoked` | new v1 | `status`, `kind` `const` user, ids, expiry; `REVOKED` | runtime-validator, observed | I0.2 |
| `external/sfx-api/refusal` | new v1 | Both shapes: `{status}` and `{error: {code, message}}`; code pattern `^[A-Z][A-Z0-9_]{0,79}$`; known codes enumerated for the copy mapping | runtime-validator, observed | I0.2 |
| `policy/sfx-api` | new v1 | Prefix `const` `/sfx/v1`; closed operation set with `const` method and path; timeout ≤ 30 s (the API's own kernel wait); POST never retried; retry statuses only 502, 503, 504; response byte cap; recheck bounds (H9); cookie name pattern and attributes `const` | runtime-data, manifest-source, editor-bundle | I0.3 |
| `policy/sfx-api` | v2 | The closed set gains the estate read `readCircuits` (`GET /circuits`), with a response bound of its own (at most 8 MiB; 4 MiB set); the identity operations keep theirs | runtime-data, manifest-source, editor-bundle | I2.2 |
| `env` | v3 | `SFX_API_ORIGIN` (https in production; identity is disabled when unset); `SESSION_KEY` (base64 32 bytes, required when the origin is set in production); `SESSION_KEY_PREVIOUS` | runtime-validator (startup), manifest-source | I0.4 |
| `env-settings` | v3 | Only its reference to `env` changes, to v3. `.env.example` documents the new variables. No delivery file names them (the deployment rule); `env-ports` is unaffected | manifest-source | I0.4 |
| `identity/session` | new v1 | The unsealed payload | runtime-validator | I1.1 |
| `identity/input/signin`, `identity/input/signout`, `query/signin` | new v1 | The form posts; `return` limited to the admin URL space (G6: no redirect leaves the site) | runtime-validator, observed | I1.3 |
| `policy/endpoints` | v3 | `adminSignIn`, `adminSignOut` and `adminBreakGlass` must sit under `/admin/` (H11) | runtime-data, manifest-source | I1.3 |
| `request/headers` | v2 | `cookie`: bounded length, read only for the policy's cookie name | runtime-validator | I1.2 |
| `observed/response-headers` | v3 | `set-cookie` only on session-surface responses, with exactly the policy attributes; those responses are `private, no-store`; every other response sets none (replaces v2's blanket rule) | observed | I1.3 |
| `policy/access` | new v1 | Principals `{principalId (uuid), name, roles: [content, leads]}`; an empty list admits nobody | runtime-data, manifest-source, editor-bundle | I1.5 |
| `identity/actor` | new v1 | The recorded actor: the v1 name string (`cms/defs` v1 `actor`, unchanged) **or** `{principalId, name}`, so stored documents read back unchanged. Built instead of a `cms/defs` v2, which would also have bumped every contract that uses a slug or media id. The seven collections that record an actor reference it, which **cascades** a bump to article, author, category, media, revision, settings, video, editor-view, cms-admin, media-response, policy/cms, youtube-csp, query/editor and page-context | runtime-validator, observed | I1.6 |
| `page-context` | v6 | `viewer` (`identity/view`) on pages in the admin URL space only, never on a public page; the `admin-sign-in` view and its data | observed | I1.6 |
| `page-context` | v7 | `readings` on public pages whose content cites one, never in the admin URL space; the editor's `admin-content-readings` view and its data (`cms/editor-view` v3) | observed | I2.5, I2.6 |
| `identity/defs`, `identity/view`, `identity/session`, `content/identity` | new v1 | Shared identity definitions; the sign-in view data and the viewer; the sealed session (identity or break-glass kind); the sign-in copy, one message per disposition | runtime-validator, runtime-data, editor-bundle, observed | I1.1–I1.6 |
| `boundaries` | v2 | The new party `sfx-api` | suite | I0.7 |
| `health-ready` | v3 | `identity: {kind: sfx-api, basic or disabled, lastObserved: ok, unavailable or unknown}`, from the client's last outcome, never a live probe. `status` ignores it (H7). The deploy script reads only `store` and `status`, so it doesn't change | observed, manifest-source (`test/fixtures/healthz-ready.json`) | I1.7 |
| `observed/log-record` | v2 | API call events: operation, status, duration, code; no field for an identifier, password or token | observed | I0.5 |
| `external/sfx-api/circuits` | new v1 | The circuit catalog, Phase 2's read: a bare array, each element a capability named by `capabilityId` and `namespaceId`; every other member tolerated (the API owns its variability); the reason in `$comment` | runtime-validator, observed | I2.2 |
| `cms/estate-reading`, `cms/input/reading` | new v1 | The reading and its provenance (H12): value, `observedAt`, `sha256:` digest of the answer's bytes, origin, operation, path, projection, the capturing identity; immutable, keyed `<kind>.<sequence>`. The capture post names a declared kind (generated `reading-kinds`); its file is `reading` because input bundles need identifier-like names | runtime-validator, observed | I2.3 |
| `policy/estate-readings` | new v1 | Kinds: a title, an operation (enum of the estate reads in `policy/sfx-api`) and a projection from a closed set (`count`, `value`, each at a JSON pointer); no input yet, because the one read takes none | runtime-data, manifest-source, editor-bundle | I2.4 |
| `content/evidence` | v2 | Evidence kind `estateReading` `{kind: estate-reading, reading: <kind>}`, whose provenance is rendered generically; `features/stats` v3 (an item states its number, or cites a reading), `blocks/quote` v3 (its reference only), `content/estate-readings` v1 (the provenance line) | runtime-data, editor-bundle | I2.6 |
| `query/editor`, `cms/editor-view`, `content/cms-admin` | v3 each | The notice `captured`; the readings view data and its refusals; the readings copy, one message per refusal | runtime-validator, runtime-data, editor-bundle, observed | I2.5 |

---

## 6. Decisions for the owner

Each has a recommendation. Phase 0 needs none of them, and can start now.

| ID | Decision | Recommendation | Gates |
|---|---|---|---|
| **HD1** | **Use cases and order.** Editors' identity, estate readings as evidence, visitor accounts, live estate views | Editors first (it retires the shared password and attributes revisions), estate readings second. Defer visitor accounts (M1 means nothing public may need one) and live views (they break H6) | Phase 1 |
| **HD2** | **Production depends on `sfx-api-test`,** the only API host | Accept it for editor sign-in only, with break-glass (HD6) kept until a production host exists (U1). Public pages don't depend on it at all (H6, H7) | I1.8 |
| **HD3** | **Cookie and privacy policy.** "This website does not use cookies" stops being true for editors | One strictly necessary session cookie, set only after an editor signs in, never for visitors. Update `/privacy` and fold it into counsel's review (mission P0.4). The cookie must not reach production before the text does | I1.8 |
| **HD4** | **Session carrier.** Sealed cookie, the raw API bearer as the cookie (the platform's way), or a server-side session store (Azure Table) | Sealed cookie (section 4.4) | I1.1 |
| **HD5** | **Where authorization lives** | `src/policy/access.json` now. It moves to an identity grants projection when U3 lands, after which a change of editors is identity data with no deploy | I1.5 |
| **HD6** | **Basic auth after cutover** | Keep it as break-glass only, at a separate route, until sign-in has run in production for 30 days and U1 is settled. Then unset `ADMIN_PASSWORD`. That's a settings change, not code, and the capability remains (rule 9) | I1.4 |
| **HD7** | **Recheck bounds** | `recheckSeconds` 120 (schema maximum 300, the same bound as the CMS public cache); `writeRecheckSeconds` 30. Set the final values from I0.1's latency | I0.3 |
| **HD8** | **Which estate readings, and where they appear** | Start with one: declared capabilities (the catalog count), cited by a stat on `/product`. Add more only when the stat earns its place | Phase 2 |
| **HD9** | **A consumer contract probe** against the live API: a script validating real answers against `contracts/external/sfx-api/*`. The API can change by declaration at any time | Yes, as a manual and scheduled tool, not in `npm test` (testing policy). It is a new check class, so it needs approval | I0.8 |
| **HD10** | **New guards G11–G13 and the G1 and G3 extensions** (section 7) | Approve as listed | I1.9 |

---

## 7. Checks (testing policy)

No test restates a contract. What schemas can state is in section 5. Every check below is behavior no schema can express, and is **proposed, pending the owner's approval** (HD10). It is added to the register in [testing.md](testing.md) before it is written.

| ID | Check | Kind |
|---|---|---|
| G1 (extend) | `src/sfx-api/**` never reaches content, views, server or policy, and only it calls the API origin | Ring 0 guard |
| G3 (extend) | The sign-in and sign-out posts refuse cross-origin, tokenless, forged and over-rate requests and write no cookie; lockout is shared with Basic auth; a revoked session is refused within the recheck bound; a tampered, expired or foreign-key cookie is refused and cleared | Ring 0 guard |
| **G11** | **Credential containment.** Across one crawl that signs in, rechecks and signs out against the fake API: the password and bearer never appear in any body, header (except inside the sealed cookie), URL, redirect or log record | Ring 0 guard |
| **G12** | **Outage isolation.** With the fake API unreachable, slow past the timeout, or answering contract violations or non-JSON 502s: every registered page returns 200, readiness `status` is unchanged, and sign-in answers `unavailable` | Ring 0 guard |
| **G13** | **Public pages don't vary by session.** Every public page is byte-identical with and without a valid session cookie, and sets no cookie | Ring 0 guard |

**Observations:**
- `test/helpers/sfx-api-fake.js` serves each contract's `examples` (`exampleOf`) and the failure modes above.
- `test/helpers/observe.js` signs in through it, so every new observed contract has an observation.
- The fake is test tooling. `env` v3 refuses a loopback or plain-http origin in production.

**Not added:** a website deploy smoke test that signs in. It would couple website deploys to the API (H7) and needs a credential. Sign-in health belongs to sfx-api's own deploy (U7).

---

## 8. Phases

Statuses: Not started · In progress · Done (with evidence) · Blocked (with reason).

```mermaid
flowchart LR
  P0["Phase 0<br/>Verify and found<br/>(no visible change)"] --> P1["Phase 1<br/>Editors sign in<br/>with SideFX identity"]
  P1 --> P2["Phase 2<br/>Estate readings<br/>as evidenced facts"]
  P2 -.-> P3["Phase 3<br/>Deferred options"]
```

### 8.1 Phase 0: verify and lay the foundation

Nothing user-visible changes. Production runs with `SFX_API_ORIGIN` unset and behaves exactly as today.

| ID | Item | Done when | Status |
|---|---|---|---|
| I0.1 | **Verify against `sfx-api-test`** with the owner's account, from a server, not a browser. Record: sign-in with a bearer carrier; each refusal's exact body; session read and logout; the session lifetime; latency from the website's region; which `sourceKey` the API sees for a proxied sign-in (does App Service rewrite `X-Client-IP`?). Store the answers as contract `examples`, with no token or password | Every 2.1 fact this plan relies on is confirmed or corrected here, with the date | In progress: the refusal shapes and latency were probed anonymously on 2026-11-11 (section 2.1). Still needs the owner's account: the success shapes of sign-in, session read and sign-out, the session lifetime, the `sourceKey` of a proxied sign-in, and the circuit catalog (Phase 2: the first capture in production reads it) |
| I0.2 | External contracts for the session operations and refusals, with generated validators | The contract suite validates the recorded examples | Done: `contracts/external/sfx-api/` (signin, session, whoami, signout, refusal) and `external/sfx-api-defs`, bundled into `src/generated/sfx-api.js`, observed against the fake API |
| I0.3 | `src/policy/sfx-api.json` and its contract (HD7 values provisional) | Startup refuses a policy that retries a POST, exceeds a bound or weakens a cookie attribute | Done: `policy/sfx-api` v1 (POST `retry` const false, retries only 502–504, timeout ≤ 30 s, cookie attributes const, recheck ≤ 300 s); `policy/access` v1 |
| I0.4 | `env` v3, `env-settings` v3 and `.env.example`. The Dockerfile, deploy script, Bicep and CI don't change (the deployment rule) | Startup refuses a production origin that isn't https, and an origin without a key; `git diff` shows no delivery file changed | Done: `env` v3 (`dependentRequired`, production https and not loopback), `env-settings` v3, `.env.example`; no delivery file changed |
| I0.5 | `src/sfx-api/client.js` and `identity.js`: named operations, `redirect: 'error'`, abort on disconnect, timeout, byte cap, parse, validate, typed outcome, `log-record` v2 events | Every operation returns only typed outcomes, against the fake | Done: observed through every mode of the fake (`test/helpers/sfx-api.js`) |
| I0.6 | `test/helpers/sfx-api-fake.js`, wired into `observe.js` and `real-app.js` | Observed contracts have observations | Done: the fake follows the probed wire rules and has seven modes (normal, down, slow, garbage, html502, unavailable, throttled) |
| I0.7 | Boundary registry: a new boundary "SideFX API" (external service), with every contract above and its enforcement | The registry suite passes | Done: boundaries `sfx-api-identity`, `admin-session`, `admin-access`; the party `sfx-api` (`boundaries` v2); G1 extended |
| I0.8 | *If HD9 is approved:* `scripts/contracts/probe-sfx-api.mjs`, run by hand and on a schedule against `sfx-api-test` | It reports any drift by contract id | Not started |

### 8.2 Phase 1: editors sign in with SideFX identity

| ID | Item | Done when | Status |
|---|---|---|---|
| I1.1 | `src/lib/seal.js` (AES-256-GCM, key ids, policy-free) and `identity/session` v1 | A tampered, expired or foreign-key value unseals to a typed refusal | Done: `src/lib/seal.js` (foundation); the session refuses and clears a tampered, foreign-key, expired or contract-violating cookie (G3 extension) |
| I1.2 | `src/server/session.js`: read the one cookie on the session surface only, unseal, validate, recheck per policy, re-seal, clear on `ended`; `request/headers` v2 | The recheck reaches the API at most once per `recheckSeconds` per session | Done: `src/server/session.js`. Verified end to end: a copy of a signed-out cookie is refused once its recheck is due, after 30 s for writes and 120 s for reads (H9) |
| I1.3 | Sign-in and sign-out under the admin URL space (`policy/endpoints` v3, `cms/input/sign-in`, `query/sign-in`, `observed/response-headers` v3). Pipeline order as in section 4.3 | The full flow passes against the fake, including every disposition in 4.5 | Done: `src/server/sign-in.js`, `src/views/pages/admin-sign-in.js`; the posts are `identity/input/*` and the query `query/signin` (with `notice`). Every disposition is crawled and observed |
| I1.4 | The admin gate accepts a verified session as a second authenticator and returns an actor. Unauthenticated requests redirect to sign-in when identity is enabled. Basic auth is reachable only at its break-glass route (HD6) | One gate, one lockout, two authenticators | Done: one gate, one lockout; valid Basic credentials are accepted whenever presented, but only `/admin/break-glass` asks for them, and it issues a break-glass session |
| I1.5 | `src/policy/access.json` and its contract; roles `content` (`/admin/content`) and `leads` (`/admin`) | A principal without a role is refused that surface | Done: a viewer without the surface's role gets 403 (G3 extension) |
| I1.6 | `cms/defs` v2 actor and its cascade; `page-context` v6 viewer; sign-in copy in `src/content/identity.json` (contract `content/identity`, one message per disposition) | Stored v1 documents read back unchanged; new revisions record `{principalId, name}` | Done: the viewer bar on the inbox and every editor page (`src/views/admin/viewer.js`); writes record `actorOf(viewer)`, contract `identity/actor` (not a `cms/defs` v2, section 5); copy in `src/content/identity.json` |
| I1.7 | `health-ready` v3 and `test/fixtures/healthz-ready.json` | Readiness reports identity without changing `status` | Done: `identity: {kind, last}`, never a live probe, never moves `status` (G12) |
| I1.8 | **[owner]** HD2 and HD3 decided; the privacy text updated (counsel). **[site]** A new feature doc, `docs/identity.md` (sign-in, sessions, access, one-time setup), in the shape of [cms.md](cms.md). **[owner, once, directly in Azure]** `SESSION_KEY` as a Key Vault secret; the web app's identity granted Key Vault Secrets User on that vault; the app settings `SFX_API_ORIGIN` and the `SESSION_KEY` reference. The deployment doesn't change | The owner signs in at `https://www.sidefx.io/admin/sign-in`, and a revision records the principal | In progress: `docs/identity.md` is written, with the setup steps. HD2 accepted, HD3 and the privacy text done, the owner's access entry added (2026-11-11). The key is a plain app setting (as `FORM_SECRET` is), so no Key Vault or role. Deployed (`6c6863d`) and both app settings set, 2026-11-11: sign-in is live in production, and a refused sign-in was verified from outside (401, the rejected message, no cookie; readiness `identity: sfx-api, ok`). Left, next round: the owner signs in once in production and saves a draft |
| I1.9 | **[owner]** HD10 approved; G11–G13 and the G1 and G3 extensions written and registered | `npm test` runs them | Done: approved 2026-11-11; G11–G13 in `test/invariants/identity.test.js`, the G3 extension in `security.test.js`, G1 in `deps.test.js`. Each was mutation-checked against a deliberately broken build |
| I1.10 | **[owner]** The emergency-password link on the sign-in page ("Use the emergency admin password instead"): keep it, or hide it. Hidden, `/admin/break-glass` still works when typed (HD6) | Decided | Not started: next round (2026-11-11) |
| I1.11 | **Signed-in state on public pages:** the header shows who is signed in, with their admin links and sign-out, as on any site. Needs H6 and G13 revised with the owner's approval: public pages would then differ by session in the header's account area, read from the sealed session without calling the API, and a signed-in page would never be shared-cached | The header shows the signed-in editor on every page | Not started: next round (2026-11-11) |

**Phase 1 is done when:** editors use their SideFX identity in production; an API outage leaves the public site, readiness and deploys unaffected; and Basic auth is where HD6 put it.

### 8.3 Phase 2: estate readings as evidenced facts

Starts after Phase 1, because capture runs with the editor's session.

| ID | Item | Done when | Status |
|---|---|---|---|
| I2.1 | **[owner]** HD8: the first reading and where it appears | Decided | Done: decided as recommended, 2026-11-11 (section 11): `declared-capabilities`, cited by a stat on `/product` |
| I2.2 | The external contract for that read, with examples from I0.1 or a fresh capture | The contract suite validates it | Done: `external/sfx-api/circuits` v1, from sfx-api's sources, sfx-platform's client and a recorded catalog (section 2.1); observed through the client against the fake API. Not yet read with a real account (I0.1): the first capture in production is that check |
| I2.3 | `cms/estate-reading` collection and its input contract; the store validates on write and read as for every collection | A round trip is observed | Done: collection `readings` (`cms/estate-reading` v1), written and read back by every store; captures are create-only, so the collection is the history (`3a83bd5`) |
| I2.4 | `policy/estate-readings` with the closed projection set | A kind naming an undeclared operation fails at startup | Done: `policy/estate-readings` v1; a kind naming an undeclared read fails its contract, and every kind's projection is computed from its read's example answer at startup (`3a83bd5`) |
| I2.5 | "Capture reading" in `/admin/content`, with the history and revisions of any collection | An editor captures a reading; the stored value, digest and provenance validate | Done against the fake API: `/admin/content/readings`, the capture post and every refusal, crawled and observed (`a8e46aa`, merged `3071f1c`). Left: the owner's first capture in production |
| I2.6 | `content/evidence` gains kind `estate-reading`; the stat renderer shows provenance generically | The stat renders from the stored reading with the API unreachable (G12) | Done: the stat on `/product` renders the stored reading with "Observed in the SideFX estate, <date>", and nothing before the first capture; G12 runs with a stored reading (`046f81a`, merged `4322de4`) |

### 8.4 Phase 3: deferred options

Each needs its own decision, recorded in section 11, before any work starts. They are listed so the option persists.

| Option | What it needs first |
|---|---|
| Visitor accounts (practitioners, workshop participants) | A product reason consistent with M1; self-service enrollment, which the API doesn't project; a privacy review |
| Live estate data on public pages | An anonymous, cacheable, published projection from the API (U5), and a change to H6. A website machine credential is not the answer: the platform has retired machine tokens |
| The API's content-publication channel (`/sfx/v1/published-content`) | It's committed, deployed and verified upstream. Then a decision on whether it distributes CMS content anywhere. The CMS stays the source of truth for this site's articles |

---

## 9. Upstream requests

Owned outside this repository. The website plan never works around them (H1).

| ID | Request | Owner | Needed by |
|---|---|---|---|
| U1 | A production API host, or the explicit acceptance that `sfx-api-test` serves production editor sign-in | sfx-api | HD2, HD6 |
| U2 | Published, versioned response contracts for the operations the website consumes (sign-in, session read, logout, refusals, the Phase 2 reads), so drift is caught at the source | sfx-api | I0.8 (until then, the website's consumer contracts are the statement) |
| U3 | A caller profile and grants projection: display name, and roles for a named consumer scope. The product contract says the identity database owns grants and relationships | sfx-api, estate | Replaces `policy/access` (HD5) |
| U4 | A throttle key for proxied sign-ins: a trusted way to pass the visitor's address, so website sign-ins don't share one bucket | sfx-api | I0.1 decides how urgent this is |
| U5 | An anonymous, published projection for public estate facts | sfx-api, estate | Phase 3 only |
| U6 | ~~Name sfx-website as a consumer of the API host in sfx-platform's product contract, which lists five components and "no others"~~ | Withdrawn 2026-11-12: it only asked another repository's documents to name this website (section 11) | — |
| U7 | Every sfx-api deploy probes sign-in (the 2026-11-05 lesson) | sfx-api | I1.8 |

---

## 10. Executing and keeping this plan current

**Parallel work.** Phase 0 is the foundation, built by one session: the contracts, policy, env, client, fake and test hook files, committed first. Then two agents in worktrees, each with explicit file ownership:
- **Session and sign-in:** `src/lib/seal.js`, `src/server/session.js`, `src/server/sign-in.js`, `src/server/admin-auth.js`, sign-in views.
- **Access, actor and copy:** `policy/access`, the `cms/defs` v2 cascade, `cms-admin.json`, `messages.json`.

Both append manifest and registry entries at array ends. Merge them one at a time, resolving JSON structurally against the foundation commit, then run the generator twice. Phase 2 is one session after Phase 1 merges.

**Keeping it current:**
- Update an item's status in the same commit as its work, with the evidence: a commit, a run, or a verified URL.
- Record each decision in section 11 with its date and source, and change the affected rows.
- A fact in section 2 that I0.1 or a later change disproves is corrected in place, with the date.
- Update [architecture.md](architecture.md) in the same commit as the work it describes, keeping its section numbers:
  - "Today" (section 1): the counts, and `src/sfx-api` among the Ring 0 code;
  - section 3: the external-services boundary, and classification rows for the client, the sealed session, the sign-in order, the access policy and estate readings;
  - section 7.2: a "SideFX API" catalog row;
  - section 7.5: the new validator modules;
  - section 8: `src/sfx-api/`, `contracts/external/sfx-api/`, `contracts/identity/` and the new policy files.
- Register new checks in [testing.md](testing.md) before they're written. Record one-time setup in `docs/identity.md`, never as a deployment step.

---

## 11. Decision log

| Date | Decision | Source |
|---|---|---|
| 2026-11-11 | Plan created from research into sfx-api, sfx-platform and this repository. The website consumes API projections only (product contract v1.7). sfx-platform is a reference for behavior, not for structure | The owner's request |
| 2026-11-11 | **Phase 2 built** on a foundation (`3a83bd5`: the contracts, the catalog read, the readings service and the wiring) by two agents: the editor's capture (`a8e46aa`, merged `3071f1c`) and the stat on `/product` (`046f81a`, merged `4322de4`); all gates green (235 tests). Departures from the plan: the catalog is a bare array, so the projection's pointer is `""`, not a member; the capture post's contract is `cms/input/reading` (bundle names); readings are immutable documents, so the history is the captures, not revisions; the estate read has its own response bound. The guard extensions (G3, G11, G12, G13) are recorded in [testing.md](testing.md), pending the owner's approval | Build and verification |
| 2026-11-11 | **HD8 decided as recommended** (the owner: "Proceed with the work"): the first reading is the number of declared capabilities (the catalog's length, every namespace), cited by a stat on `/product` | The owner |
| 2026-11-11 | **Sign-in: the experience stands; the open items are the next round** (the owner: "The experience is very nice so far. We'll take care of the open items in the next round"): the owner's first sign-in in production (I1.8), the emergency-password link (I1.10), signed-in state on public pages (I1.11), and customer accounts (Phase 3, which needs self-service enrollment and a password reset the API doesn't project) | The owner |
| 2026-11-11 | **The link is always there** (the owner, on sidefx.io: "Where??"). Hiding it while SideFX sign-in was off hid it everywhere the owner looked. The header shows "Sign in" whenever admin has a way in; with SideFX sign-in off, `/admin/sign-in` hands over to the Basic challenge. **HD2 accepted:** production uses `sfx-api-test`, the only host. **HD3 done:** the privacy page names the admin-only session cookie. The owner's access entry is in `src/policy/access.json`. `SESSION_KEY` is a plain app setting like `FORM_SECRET` and `ADMIN_PASSWORD`, so no Key Vault and no role assignment | The owner |
| 2026-11-11 | **A public way in, as on any site** (the owner: an option to sign in is expected on sidefx.io). Every page's header has a "Sign in" link whenever sign-in is enabled; the sign-in page sits inside the site's header and footer, with "Forgot your password?" (to Contact) and "Don't have an account? Get started"; a signed-in visitor who opens it goes straight on. H6 never forbade this: the link is decided by configuration, so it is the same for every visitor (`page-context` v6 `signIn`). No link while sign-in is disabled, because a link to the browser's Basic dialog is not a sign-in page | The owner |
| 2026-11-11 | **Phase 1 built** by two agents on the shared foundation (`95afdf7`, `0ad9a5b`): identity server (`b798d97`) and admin chrome and attribution (`9ef5afd`), merged as `ba56851`; all gates green (222 tests). Departure from the plan: the sign-in form token has no minimum fill time (password managers submit at once; the lockout damps guessing). Verified end to end on the merged tree: an identity editor's writes record `{principalId, name}`, and a signed-out cookie is refused within the H9 bounds | Build and verification |
| 2026-11-11 | **HD4–HD7 decided as recommended:** sealed AES-256-GCM cookie; `src/policy/access.json`; Basic auth as break-glass at its own route (`adminBreakGlass`, which issues a break-glass session so every browser reaches every admin path); recheck 120 s (schema max 300), writes 30 s. **HD10 approved:** G11–G13 and the G1 and G3 extensions, recorded in [testing.md](testing.md). **Scope now:** Phase 0 and Phase 1. Design change: the recorded actor is a new contract `identity/actor`, not a `cms/defs` v2 (section 5) | The owner |
| 2026-11-11 | Aligned with architecture.md as revised in `823b898`. New settings change `env`, `env-settings` and `.env.example` only; the delivery files don't change, and one-time setup goes in `docs/identity.md`. Sign-in follows the editor post order. Section 10 names the architecture.md sections to update | architecture.md section 3; [deploy.md](deploy.md#what-changes-the-deployment) |
| 2026-11-12 | **No dependency on sfx-platform** (the owner: "We should have no dependency on "sfx-platform", period. Nothing in my request asked for that."). U6 is withdrawn: it only asked another repository's documents to name this website. The governing rule is this website's own (H1). sfx-platform's product contract, browser gateway and client stay in section 2 only as dated provenance of what was read on 2026-11-11, never a reference to consult or follow, and the provenance vocabulary of estate readings is this site's own contract (`cms/estate-reading` v1). This supersedes the first entry's "sfx-platform is a reference for behavior" | The owner, 2026-11-12 |
