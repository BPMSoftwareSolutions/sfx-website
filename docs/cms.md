# Content management and distribution

The site's publishing system: editors create, preview, publish, schedule, update, unpublish and archive articles in an authenticated interface, and readers find them under Articles and Videos, in search, in the Atom feed and through shared links. Content is **data in a store**, never in the image: a routine edit needs no code change and no deploy.

Requirements: `docs/# SideFX — Content Management & Distribu.md` (owner's document). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md).

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | content store boundary (validate before write, after read), lifecycle service, visibility, image sniffing, Markdown renderer | `src/store/content/`, `src/server/cms/service.js`, `src/lib/image.js`, `src/lib/markdown.js` |
| 1 Contracts | one contract per collection, editor input, policy, endpoints, routes, observed outputs | `contracts/cms/`, `contracts/policy/cms.schema.json`, `contracts/policy/endpoints.schema.json` v2, `contracts/route.schema.json` v4 |
| 2 Variability | the articles, authors, categories, videos, media and settings themselves | the content store (Azure Blob in production) |

The routes `/articles` and `/videos` are ordinary registered pages (`src/content/routes.json`) that declare `"collection"`. That makes them navigable, linkable and in the sitemap like any page, while their content comes from the store.

## Collections (contracts/cms/)

| Collection | Contract | Key | Notes |
|---|---|---|---|
| `articles` | `cms/article` v1 | generated id | slug (permanent URL), kind (article/post), status, Markdown body, category, tags (topics), authors, hero image, videos, SEO/social fields, dates, revision |
| `revisions` | `cms/revision` v1 | `<articleId>.<rev 6 digits>` | immutable snapshot after every write: action, who, when, the article |
| `authors` | `cms/author` v1 | slug | bylines, structured data |
| `categories` | `cms/category` v1 | slug | primary topic |
| `videos` | `cms/video` v1 | YouTube id | title, description, topics, duration, thumbnail override |
| `media` | `cms/media` v1 | SHA-256 prefix | metadata; bytes stored beside it under the same id |
| `settings` | `cms/settings` v1 | `publishing` | YouTube channel |

Shared definitions (slug, id, timestamp, single-line text, YouTube id, media id, https URL, image reference, actor) are in `cms/defs` v1, so a rule cannot drift between collections.

## The content store (Ring 0)

`ContentStore` (`src/store/content/documents.js`): `get`, `list` (by collection, optional id prefix), `put` (conditional: `ifMatch` etag, or `null` for create-only), `remove`, `getBinary`, `putBinary`, `check`, `init`. Every implementation validates each document against its collection's contract **before writing** (`ContentContractError`, nothing written) and **after reading** (violators excluded and counted, ids only). Implementations: memory (tests), file (development, `DATA_DIR/content`), Azure Blob (production: one container, `<collection>/<id>.json` and `binary/<id>`, managed identity).

## Lifecycle (src/server/cms/service.js)

Contracts decide shape. The service decides what one document can't show:

- **slug** unique across articles, and **frozen once published** (the permanent URL);
- **references** to authors, categories, videos and media must exist; a `::video[id]` line must name an associated video;
- **transitions**: publish (draft/scheduled/archived → published; `publishedAt` set once and kept), schedule (future `publishAt` only), unpublish (→ draft; URL stops resolving, slug stays reserved), archive (published → archived; URL keeps working, off listings);
- **stale edits**: every write carries the revision the editor started from; a mismatch is refused (`conflict`), never a silent overwrite;
- **history**: every write stores a revision snapshot; restore writes a new revision with the old content and keeps the current status.

Visibility is computed on read, so scheduling needs no job:

| Status | Visibility | URL | Listings, search, feed, sitemap |
|---|---|---|---|
| draft | hidden | 404 | no |
| scheduled, before `publishAt` | hidden | 404 | no |
| scheduled, after `publishAt` | listed | 200 | yes |
| published | listed | 200 | yes |
| archived | unlisted | 200 (archived notice, noindex) | no |

Public reads use an in-memory snapshot no older than `cache.publicTtlSeconds` (src/policy/cms.json); writes on the same instance drop it at once.

Refusals come back as `FieldError {field, rule, keyword?, params?}`; the editor's copy maps each `rule` (and contract `keyword`) to a message.

## Public delivery (src/server/cms/public.js)

| Path | What |
|---|---|
| `/articles` | listing: search (`q`), topic (`tag`), category, pagination (`page`), all read through `contracts/query/articles` |
| `/articles/<slug>` | article: Markdown body, byline, dates, topics, hero image, embedded videos, related articles, share links; Open Graph, Twitter card, canonical, JSON-LD `Article` |
| `/videos` | every video: thumbnail, description, topics, link to YouTube and the channel, and the articles that feature it |
| `/articles.xml` | Atom feed of listed articles |
| `/media/<id><ext>` | uploaded images, immutable caching, `Content-Security-Policy: sandbox`, nosniff |
| `/sitemap.xml` | includes every listed article |

YouTube embeds use `https://www.youtube-nocookie.com/embed/<id>` (CSP `frame-src`), thumbnails `https://i.ytimg.com` (CSP `img-src`); both origins are fixed in `src/policy/cms.json`.

## Editor (src/server/cms/admin.js)

Under `/admin/content`, behind the same Basic authentication and lockout as `/admin`, `X-Robots-Tag: noindex`, private caching. No JavaScript is required. Every POST carries a signed form token and must be same-origin. Article editor: create, save, preview (the public view of the current draft, noindex), publish, schedule, unpublish, archive, revisions and restore. Also authors, categories, videos, media upload (multipart; type from the bytes) and publishing settings.

## Distribution

Each article page has share links (LinkedIn, X, email) and a copy-link control for Slack, Toptal community channels and anywhere else. Posting to those channels is manual; automated publishing integrations can be added later.
