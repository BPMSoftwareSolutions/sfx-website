# Estate readings

A public number that comes from the SideFX estate, such as the number of declared capabilities, is a **reading**: an editor captures it from the declared SideFX API with their own session, the website stores it with its provenance, and public pages render the stored value, never the API. Changing the number is a capture, with no commit and no deploy.

Plan and decisions: [sfx-api-integration-plan.md](sfx-api-integration-plan.md) (section 4.6, invariants H6, H7 and H12, Phase 2, decision HD8). Sign-in: [identity.md](identity.md). Content system: [cms.md](cms.md). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md).

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | The estate read (with the editor's bearer, validated by its contract, a response bound of its own), the projection (one value from a validated answer, from a closed set), the readings service (create-only captures, history, the latest reading for public pages, which never throws), and the renderer handing a page only the readings its content cites | `src/sfx-api/estate.js`, `src/lib/projection.js`, `src/server/cms/readings.js`, `src/server/render.js`, `src/app.js` |
| 1 Contracts | The catalog answer (`external/sfx-api/circuits`), the read in the client policy (`policy/sfx-api` `readCircuits`), the kinds (`policy/estate-readings`), the stored reading (`cms/estate-reading`), the capture post (`cms/input/reading`), the evidence a stat cites (`content/evidence` `estateReading`, `features/stats`), the page context (`page-context` `readings`), the provenance copy (`content/estate-readings`) | `contracts/` |
| 2 Variability | Which readings exist; the readings themselves; where a page cites one and how it labels it | `src/policy/estate-readings.json`, the content store (collection `readings`), `src/content/pages/*.json`, `src/content/estate-readings.json` |

## How a reading flows

1. **A kind** is declared in `src/policy/estate-readings.json`: a title, the SideFX API read it uses (an operation of `src/policy/sfx-api.json`) and a projection. Today there is one:

   | Kind | Read | Projection | What it is |
   |---|---|---|---|
   | `declared-capabilities` | `readCircuits`: `GET /sfx/v1/circuits` | `count` at `""` (the whole answer) | the number of capabilities the estate declares, across every namespace |

2. **Capture** (in `/admin/content`, see [The editor](#the-editor)): the website reads the kind's operation with the editor's own bearer, from their sealed session. The answer is validated by its contract, then the projection computes one value: `count` is the length of the array at a JSON pointer, `value` the string, number or boolean at one. The service stores a new document; it never changes one.
3. **The stored reading** (`cms/estate-reading` v1, collection `readings`, key `<kind>.<sequence>`): the value; `observedAt`, when the website received the answer; `digest`, the SHA-256 of the answer's bytes exactly as received (`sha256:<hex>`); `source`, the API origin, operation, method, path and projection; and `capturedBy`, the editor's `{principalId, name}`. Every capture is kept, so the collection is the history.
4. **A page cites a kind** in its content, as the evidence of a stat: `{"label": "Declared capabilities", "evidence": {"kind": "estate-reading", "reading": "declared-capabilities"}}` (`features/stats` v3, `content/evidence` v2). The composition root finds every page whose content cites a kind, and only those pages read the store while rendering. The page receives the latest reading of each kind it cites as `ctx.readings`.
5. **The stat renders** the value and the provenance line from `src/content/estate-readings.json`, with the date in the site's date format: "Observed in the SideFX estate, November 11, 2026". The provenance is rendered generically, so a new reading, or a new kind, is never a content edit.

The digest (`sha256:` and 64 lowercase hex digits) and `observedAt` (an RFC 3339 instant) are this site's own contract, `cms/estate-reading` v1. The pair was chosen on 2026-11-11 to match the source kind `reader-observation` of sfx-platform's `ui-claim.v1` as read then; the contract follows no other project's vocabulary.

## The catalog read

`GET /sfx/v1/circuits` (sfx-api operation `read-circuit-catalog`) answers a signed-in user with a bare JSON array, one element per capability across every namespace, sorted by `capabilityId`; there is no count member and no paging. `external/sfx-api/circuits` is strict on what a reading relies on (an array of elements that each name a capability by `capabilityId` and `namespaceId`) and tolerant of the rest, because the API owns its shape and can change it by declaration. An answer that violates the contract, including `null` from an empty estate, makes the capture report the API unavailable: a zero is never stored.

The read has its own response bound (`readCircuits.maxResponseBytes`, 4 MiB; the catalog was about 0.6 MB for 740 capabilities on 2026-10-31); the identity operations keep their 64 KiB bound. It is retried once on a gateway failure, like every read. Without a caller the API answers 401 `CALLER_REQUIRED`: machine callers have no carrier (EV-014), so a capture always runs as the editor.

## Public pages

- **Never the API** (H6): a page renders stored readings only. With the API down, slow or answering garbage, the page is the same (guard G12 runs with a stored reading).
- **The same for every visitor** (H6): readings don't depend on a session (guard G13 runs with a stored reading).
- **Nothing to show, nothing shown:** a stat whose kind has no reading yet is left out, and a stats block with nothing left renders nothing, so a page reads the same before the first capture as without the block.
- **A store outage** costs a page its readings, not the page: the service logs a warning and the page renders without them. The latest readings are cached for the public cache bound (`policy/cms` `cache.publicTtlSeconds`, 30 s), whether they were read or not, so an outage costs at most one store read per bound. A capture on the same instance drops the cache at once.
- **Every kind's projection is checked at startup** against its read's example answer (the answer contract's `examples`): a kind whose projection can't succeed stops the server instead of failing at its first capture. A kind naming an undeclared read fails the policy's contract.

## The editor

**Readings** in the editor's navigation (`/admin/content/readings`, role `content`, behind the same gate as the rest of `/admin/content`) lists every declared kind:

- its title, the request it makes and how the value is computed ("Reads GET /sfx/v1/circuits", "Value: the number of items in the answer");
- its latest reading: the value, when it was observed (UTC), who captured it, the SHA-256 digest of the API's answer and the source origin; or "No reading captured yet", with the reminder that public pages leave it out until one is;
- its history, newest first (at most `policy/cms` `admin.revisionsLimit`): every capture is kept;
- **Capture now**, for an editor signed in with SideFX.

The capture post follows the editor post order (same-origin, content type, body limit from `policy/cms`, a token bound to the signed-in editor, then `cms/input/reading`), then reads with the editor's own bearer, taken from their sealed session on the server. The bearer never reaches a page, a URL or a log (H5; guard G11 covers a crawl that captures). A capture succeeds with 303 and the notice "Reading captured and stored". A refused capture stores nothing and says why, next to the kind:

| Refusal | Status | When |
|---|---|---|
| `disabled` | 503 | SideFX sign-in is off (`SFX_API_ORIGIN` unset): there is no API to read. Stored readings stay as they are |
| `needs-identity` | 403 | The viewer signed in with the emergency admin password, which has no SideFX session to read with |
| `ended` | 401 | The API no longer knows the editor's session. Sign in again, then capture |
| `unavailable` | 503 | The API is down, slow, refused the read, or answered outside its contract |
| `unusable` | 502 | A valid answer the projection finds no value in (the kind's definition may need updating) |

With SideFX sign-in off, or for a break-glass viewer, the button isn't offered, and a notice at the top says why and what to do. With no kinds declared, the section says so.

**The first capture in production** is also the first time the catalog is read with a real account (plan I0.1): sign in at `https://www.sidefx.io/admin/sign-in` with SideFX, open Readings, press Capture now. A stored reading appears at the top of the history, and `/product` shows it within the public cache bound.

## Adding a reading

- **A new kind from an existing read:** add an entry to `src/policy/estate-readings.json` (a data edit, validated at startup), then cite it from a page. The generated `reading-kinds` enum makes the capture post and page content accept it.
- **A new read:** a new operation in `src/policy/sfx-api.json` and its contract (`policy/sfx-api`), an answer contract in `contracts/external/sfx-api/` with a faithful example, the operation in `src/sfx-api/estate.js`, the operation in `policy/estate-readings`, and the fake API's route (`test/helpers/sfx-api-fake.js`). Each is a schema change, as plan H3 requires.
- **A new projection:** `src/lib/projection.js` and the projection's schema in `policy/estate-readings`, a schema change.

## Known gaps

- The catalog's shape comes from sfx-api's sources, sfx-platform's client as read on 2026-11-11 and a recorded catalog; it has not been read with a real account yet (plan I0.1). The first capture in production is that check: if the answer violates the contract, the capture is refused and nothing is published.
- `declared-capabilities` counts every namespace, including `sidefx:platform-capabilities`. Counting one namespace would be a new projection.
- A reading has no freshness rule on the website. sfx-platform treated a `reader-observation` older than 30 days as stale when read on 2026-11-11; the site shows the date instead.
