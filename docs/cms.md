# Content management and distribution

The site's publishing system: editors create, preview, publish, schedule, update, unpublish and archive articles in an authenticated interface, and readers find them under Articles and Videos, in search, in the Atom feed and through shared links. Content is **data in a store**, never in the image: a routine edit needs no code change and no deploy.

Requirements: the owner's ["SideFX — Content Management & Distribution Requirements"](content-management/%23%20SideFX%20%E2%80%94%20Content%20Management%20%26%20Distribu.md) (2026-11-10). Editorial standard: [Writing articles](#editorial-standard-and-briefs). Architecture rules: [README](../README.md#architecture-rules) and [architecture.md](architecture.md). Production storage: [Content storage (one-time setup)](#content-storage-one-time-setup).

## Rings

| Ring | What | Where |
|---|---|---|
| 0 Invariants | content store boundary (validate before write, after read), lifecycle service, visibility, image sniffing, Markdown renderer, multipart parser, editor URL space | `src/store/content/`, `src/server/cms/service.js`, `src/lib/image.js`, `src/lib/markdown.js`, `src/lib/multipart.js`, `src/lib/editor-paths.js` |
| 1 Contracts | one per collection (`cms/*`), editor input (`cms/input/*`), editor view data (`cms/editor-view`), policy (`policy/cms`, `policy/youtube-csp`), copy (`content/articles`, `content/cms-admin`), queries (`query/articles`, `query/editor`), observed outputs (`observed/articles-feed`, `observed/article-jsonld`, `observed/media-response`), Blob responses (`external/blob-list`); bumped `policy/endpoints` v2, `route` v4, `page-context` v5, `health-ready` v2, `env` v2, `policy/storage` v2 | `contracts/` |
| 2 Variability | the articles, authors, categories, videos, media and settings themselves, estate readings, and the logos (marks) | the content store (Azure Blob in production) |

The routes `/articles` and `/videos` are ordinary registered pages (`src/content/routes.json`) that declare `"collection"`. That makes them navigable, linkable and in the sitemap like any page, while their content comes from the store.

## Collections (contracts/cms/)

| Collection | Contract | Key | Notes |
|---|---|---|---|
| `articles` | `cms/article` v2 | generated id | slug (permanent URL), kind (article/post), status, Markdown body, category, tags (topics), authors, hero image, videos, SEO/social fields, dates, revision |
| `revisions` | `cms/revision` v2 | `<articleId>.<rev 6 digits>` | immutable snapshot after every write: action, who, when, the article |
| `authors` | `cms/author` v2 | slug | bylines, structured data |
| `categories` | `cms/category` v2 | slug | primary topic |
| `videos` | `cms/video` v2 | YouTube id | title, description, topics, duration, thumbnail override |
| `media` | `cms/media` v2 | SHA-256 prefix | metadata; bytes stored beside it under the same id |
| `settings` | `cms/settings` v2 | `publishing` | YouTube channel |
| `marks` | `cms/mark` v1 | `<set>.<mark>` | product logos (the approved design, [designs/marks](../designs/marks/README.md)): what each stands for, its categories, what it was made from and its terms, and the SHA-256 of each file (the SVG, the 512 px PNG tile and, for a mark drawn in one dark color, their white versions), stored once each as the binaries `mark-<first 24 hex digits>`, apart from the media, so deleting an article's image never removes a logo. Published whole by `scripts/marks/publish.mjs`, never typed; content names one as `mark:<id>` ([below](#marks-logos-named-by-reference)) |
| `readings` | `cms/estate-reading` v1 | `<kind>.<sequence>` | estate readings: one immutable document per capture, with the value, when it was observed, the SHA-256 of the SideFX API's answer, where it came from and who captured it ([estate-readings.md](estate-readings.md)) |
| `workbench` | `workbench/conversation` v1 | `p<principal>.<conversation id>` | the agentic workbench's conversations, each private to the person whose principal starts its key. They are not published content: the workbench (`src/server/workbench/`) writes them, never the editor ([workbench.md](workbench.md)) |

Shared definitions (slug, id, timestamp, single-line text, YouTube id, media id, https URL, image reference) are in `cms/defs` v1, so a rule cannot drift between collections. Who made a change (`updatedBy`, and `by` on revisions) is `identity/actor` (v2 of every collection, 2026-11-11): a Basic user name, exactly as before, or a SideFX identity `{principalId, name}` ([identity.md](identity.md)).

## The content store (Ring 0)

`ContentStore` (`src/store/content/documents.js`): `get`, `list` (by collection, optional id prefix), `put` (conditional: `ifMatch` etag, or `null` for create-only), `remove`, `getBinary`, `putBinary`, `check`, `init`. Every implementation validates each document against its collection's contract **before writing** (`ContentContractError`, nothing written) and **after reading** (violators excluded and counted, ids only). Implementations: memory (tests), file (development, `DATA_DIR/content`), Azure Blob (production: one container, `<collection>/<id>.json` and `binary/<id>`, managed identity).

## Content storage (one-time setup)

Production content lives in Azure Blob storage. It was set up once, directly in Azure, on 2026-11-10. The deployment neither creates nor checks it ([deploy.md](deploy.md#what-changes-the-deployment)).

| What | Production |
|---|---|
| Container | `content` in storage account `sfxweb878efc24`, private (no public access) |
| Access | the web app's system-assigned identity has Storage Blob Data Contributor on the storage account (no keys) |
| App setting | `AZURE_STORAGE_BLOB_ENDPOINT` = `https://sfxweb878efc24.blob.core.windows.net` (production slot). `CONTENT_CONTAINER` is unset, so the container is `content` |

The app refuses to start in production without the endpoint (`contracts/env.schema.json`), so content can never land on the container's ephemeral disk. A new environment needs the same setup, once. Changing an app setting restarts the app, and `-o none` keeps the other settings (secrets) out of the output:

```powershell
$rg = '<resource group>'; $app = '<web app>'; $acct = '<storage account>'
az storage container-rm create -g $rg --storage-account $acct -n content --public-access off -o none
$principal = az webapp identity show -g $rg -n $app --query principalId -o tsv
$storageId = az storage account show -g $rg -n $acct --query id -o tsv
az role assignment create --assignee-object-id $principal --assignee-principal-type ServicePrincipal --role 'Storage Blob Data Contributor' --scope $storageId -o none
$blob = (az storage account show -g $rg -n $acct --query primaryEndpoints.blob -o tsv).TrimEnd('/')
az webapp config appsettings set -g $rg -n $app --settings "AZURE_STORAGE_BLOB_ENDPOINT=$blob" -o none
```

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

## Writing an article

The body is Markdown, a deliberate subset rendered by `src/lib/markdown.js`. Raw HTML is never passed through.

| Write | Get |
|---|---|
| `# Heading` | a section heading with an anchor (`#` renders as h2, `##` as h3, ...: the title is the page's only h1) |
| `*em*`, `**strong**`, backticked code | emphasis, strong, inline code |
| `[text](/path)`, `[text](https://...)` | links; external ones get `rel="noopener noreferrer"`; any other scheme is plain text |
| `![alt](media:<id>)` | an uploaded image (diagrams are PNG or SVG uploads); the media library shows each item's snippet |
| fenced code blocks with a language | code examples (the language is shown; no highlighting) |
| `> quote`, lists (nested by indentation), GFM tables, `---` | the usual blocks |
| `::video[<YouTube id>]` on its own line | that associated video, embedded right there; associated videos not placed inline follow the body |

A video is added once under Videos (paste its YouTube link or id) and then associated with any number of articles.

### Editorial standard and briefs

Articles are written and reviewed to the [SideFX Article Production Standard](content-management/sidefx-article-production-standard-v1.md) (v1.0; also as [HTML](content-management/sidefx-article-production-standard-v1.html)). Every article has a brief in [docs/content-management/](content-management/), started from the [brief template](content-management/sidefx-article-brief-template-v1.md) and named `<slug>-brief.md`. The brief holds the reader promise, source status, review record, CMS handoff and lessons learned. None of it goes into the public body.

| Article | Brief | Status |
|---|---|---|
| Close the Loop. Open the Mind: A Foundation for Seeing Architecture | [close-the-loop-open-the-mind-brief.md](content-management/close-the-loop-open-the-mind-brief.md) | draft in the CMS (not published) |

## Public delivery (src/server/cms/public.js)

| Path | What |
|---|---|
| `/articles` | listing: search (`q`), topic (`tag`), category, pagination (`page`), all read through `contracts/query/articles` |
| `/articles/<slug>` | article: Markdown body, byline, dates, topics, hero image, embedded videos, related articles, share links; Open Graph, Twitter card, canonical, JSON-LD `Article` |
| `/videos` | every video: thumbnail, description, topics, link to YouTube and the channel, and the articles that feature it |
| `/articles.xml` | Atom feed of listed articles |
| `/media/<id><ext>` | uploaded images, immutable caching, `Content-Security-Policy: sandbox`, nosniff |
| `/marks/<first 24 hex digits of its SHA-256><ext>` | a logo's file, served as media is: immutable caching, sandboxed, nosniff; the extension is the one the bytes' own type decides |
| `/sitemap.xml` | includes every listed article |

## Marks: logos named by reference

The approved design is [designs/marks](../designs/marks/README.md). A logo is kept once, in the `marks` collection, and content names it by reference: a lesson's diagram, an infographic's artwork or a scene writes `mark:<set>.<mark>` (`mark:cncf.kubernetes`) and nothing else of it. One rule draws the file each place needs (`src/lib/marks.js`): the 512 px tile, or its white tile on a dark ground for a mark drawn in one dark color. An infographic's artwork binding, a paint's pattern and a thing's glyph resolve it in the engine (`src/lib/infographic/engine.js` `kitOf`, drawn by `draw.js`); a Spatial scene stands it at its tile's proportions (`src/views/workbench/scene-figure.js`); a Learning Studio diagram's icon may name one (`content/workbench-learning-diagram` v6), laid out as a square of the icon's size. A reference to a mark the store does not hold draws nothing.

The server holds the marks in memory (`src/server/cms/marks.js` `current()`): read once, then read again in the background once the held copy is older than `policy/cms` `cache.publicTtlSeconds`, so a page never waits on it but the first; the Blob store keeps the documents between listings, so a listing reads only what changed. A workbench request keeps the index current before it draws.

Publishing is `node scripts/marks/publish.mjs ai-ecosystem` (the AI ecosystem's marks, as the infographic layer made them) and `node scripts/marks/publish.mjs cncf <export-dir>` (the CNCF landscape's, as `designs/infographic-layer/scripts/landscape.mjs` exported them), through the app's own module. They write into the local proof's store (`data/proof`) unless given `--production`, which is on the owner's word: it writes into production's Blob store, named by `AZURE_STORAGE_BLOB_ENDPOINT` (the production slot's own setting, above) and signed in with your az login, and stops without publishing when that is unset. Only bytes the store does not hold yet are sent, and a document is written only when something in it changed. A vector over the contract's ceiling for one file is left out, and the mark is published with its tile.

The library, Workbench › Library › Logos, shows them ([workbench.md](workbench.md#the-logo-library)).

YouTube embeds use `https://www.youtube-nocookie.com/embed/<id>` (CSP `frame-src`), thumbnails `https://i.ytimg.com` (CSP `img-src`); both origins are fixed in `src/policy/cms.json`.

## Editor (src/server/cms/admin.js)

Under `/admin/content`, behind the same gate as `/admin` (`src/server/admin-auth.js`, one shared lockout): HTTP Basic while identity sign-in is off; once it is on, a SideFX identity with the `content` role, or the break-glass password ([identity.md](identity.md)). `X-Robots-Tag: noindex`, private caching. Every editor page shows who is signed in, with a sign-out button when the viewer holds a session. No JavaScript is required.

| Path (below `/admin/content`) | What |
|---|---|
| the endpoint itself | dashboard: every article with its status and visibility, filtered by status (`query/editor`) |
| `/articles/new`, `/articles/<id>` | the article form: Save, plus Publish, Schedule, Unpublish and Archive where the current status allows them (one rule, `allowedTransitions` in the service). Once published, the permanent public URL is shown and the slug is read-only |
| `/articles/<id>/preview` | the public article view of the latest save, noindex, with a preview banner |
| `/articles/<id>/revisions`, `.../revisions/<n>` | history (revision, action, who, when), each revision's content, and restore |
| `/authors`, `/categories`, `/videos` (with `/new`, `/<id>`) | referenced documents; deleting one still in use is refused and names the articles |
| `/media` | upload (multipart, type decided from the bytes, size limit from policy), the `media:<id>` snippet, delete when unused |
| `/readings` | estate readings: every declared kind with its latest reading and history, and **Capture now** for an editor signed in with SideFX ([estate-readings.md](estate-readings.md)) |
| `/settings` | the YouTube channel linked from the Videos page and every video |

Every POST, in order: same-origin (Origin, else Referer, present and matching), content type, body limit (`policy/cms`), a signed token bound to the signed-in editor, then the post's input contract (`contracts/cms/input/`). Refusals appear next to their fields with the typed values kept; a stale save (someone saved in between) is refused with a reload link. Successful writes redirect (303) with a notice.

## Distribution

Each article page has share links (LinkedIn, X, email; the targets are data in `src/content/articles.json`) and a copy-link button for Slack, Toptal community channels and anywhere else. Shared links unfurl from the page's Open Graph and Twitter tags: title, description, image (the SEO image, else the hero image, else the site image) and the canonical URL. Posting to those channels is manual; automated publishing integrations can be added later.

## Known gaps

- No syntax highlighting in code blocks; table column alignment is not rendered (it would need style attributes).
- No video detail pages: `/videos` lists every video with links to YouTube and to the articles that feature it.
- Filtered listings (`/articles?tag=...`) canonicalize to `/articles`.
- Byline order follows the order of the authors selected in the form; there is no drag-to-reorder.
- Mission invariant M6 (every lesson ends with a discussion link) is not yet a field of the article contract; it waits for the community venue (D9).
