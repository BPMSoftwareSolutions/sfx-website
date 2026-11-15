# Outcome views: the shape of an answer is data

**Authoring-flight requirement, 2026-11-14:** the [consumer-owned authoring-flight foundation](authoring-flight-foundation.md#7-outcome-contracts-and-views-belong-in-the-same-process) must support authoring a capability's outcome schema and its separate view declaration through OV3. The flight validates, retains, publishes and proves delivery of requested view products through existing primitives and Host operations. The consumer owns the generic process before it is declared in the estate; neither mutable workflow data nor a frontier operator may supply its missing orchestration. This is open qualification work, not a claim that the view editor's existing publication path establishes estate delivery. View selection remains by outcome contract, with no per-capability frontend implementation.

**Status** — Stages 1–3 are implemented in the website. The workbench reads structured replies from retained text pending U11. Document bytes and estate-owned presentation wait on U16, GD12 and U18. The guard extensions in section 8 remain pending under the testing policy. [Design](../designs/outcome-views/index.html)

This plan adds one foundational invariant to the workbench (W10) and the rules that hold it (V1–V9). It was checked against [architecture.md](architecture.md), the import guard (`test/invariants/deps.test.js`), the content store (`src/store/content/documents.js`) and the contracts it touches; section 5 lists every stated invariant it changes. It sits beside the [workbench plan](workbench-plan.md) (W1–W9) and the [GCP integration plan](gcp-integration-plan.md) (X1–X11, U8–U15), and coordinates the contract versions they share.

## 1. The problem

On 2026-11-12 the owner ran two objectives in the live workbench:

| Objective | OV3's answer | What the workbench showed |
|---|---|---|
| "What's NVDA market price today?" | `equity-market-price-evidence.v1`: a price, its market time and state, its source and the provider that answered | The reply as text: one paragraph of JSON |
| "Generate a financial performance report for MSFT" | `executive-financial-report.v1`: the company, a score and grade, the analysis, retention and delivery dispositions, and the report itself as an artifact (Markdown, 23,070 bytes, by digest) | The same: JSON as text, and no report |

The cause is one line. `runResult` in `src/views/workbench/turns.js` renders `out.reply` as paragraphs of text, so any structured answer prints as JSON and any Markdown answer prints with its markup showing.

Both kinds of answer are common. Of 844 OV3 replies retained on 2026-11-09 (an agent-loop verification of the OV3 network recorded that day, q05), 186 (22%) were Markdown; 3 were JSON, none then naming a contract. The structured replies above are new, and more are coming: the GCP plan's U11 asks OV3 to carry the final capability's structured outcome. The longest retained reply was 30,328 characters; the workbench keeps 20,000 and cuts a longer reply without recording the cut (`clip` in `src/server/workbench/service.js`).

Writing a view per answer in code would need a deploy for every new outcome and would put capability names into the consumer. This website's own rules rule that out: the shape of an answer is data (W10), and a declaration change reaches the consumer with no release (invariant G of the [GCP integration plan](gcp-integration-plan.md)). This plan makes two consequences true in the workbench: *consumer compatibility* (render, or name the incompatibility) and *boundary independence* (a compatible estate change needs no consumer change). The same principles were recorded on 2026-11-11 from the platform's product contract (v1.7): consumers "do not share domain capability-name switches", "presentation composition" is an estate variant, and "compatible fields and declarations using supported primitives require data changes only".

## 2. The invariant

> **W10 · The shape of an answer is data.** The workbench shows a run's outcome through the view declared for the outcome's contract: a composition of primitives from a closed inventory, bound to the outcome by pointers. An outcome with no view gets a generic structured view, and prose renders as Markdown through the site's safe subset. Raw JSON is never the answer area, and the exact data is always one tab away. Changing how an outcome looks is a data change and never a deploy; only a new primitive is code.

| Id | Rule | Enforced by |
|---|---|---|
| **V1** | **Contract first.** An answer is an outcome only when it is a JSON object naming its contract (`contractId`). Its source is OV3's structured outcome once the output carries one (U11), and until then the reply text, parsed within the policy's bounds. Anything else is prose: rendered through the Markdown subset. Nothing is guessed | Ring 0 `src/lib/outcome.js` (pure; bounds injected); `workbench/view` v2 `outcome.kind` |
| **V2** | **One view per contract, chosen by data.** A view is found by the outcome's exact contract id in the views store. No module names a contract or a capability; the store lookup is the only place an id meets a view | Structure: the renderer receives the outcome and the view, never an id to branch on; X1's content rule (GCP plan) refuses capability-shaped strings in copy |
| **V3** | **A closed vocabulary.** A view composes only primitives from the inventory (section 4.3), each with a closed props contract. The generator emits the primitive enum and the dispatch, as it does for page blocks. A new view is data; a new primitive is code and a contract, reviewed | `workbench/primitives/*` v1; generated `outcome-primitives` and `outcome-blocks`; the view contract `$ref`s the dispatch |
| **V4** | **Bindings are pointers, never code.** Every value shown is read by an RFC 6901 pointer with a declared format from a closed set. A view holds no expressions, templates, HTML, CSS, scripts or links; its labels are plain text and escaped | The view contract (pointer pattern, format enum, label bounds); `resolvePointer` in `src/lib/projection.js`; `html` escaping (Ring 0) |
| **V5** | **Nothing is silently dropped.** A view accounts for every member the outcome carries: bound, or listed as omitted with a reason. A member it doesn't account for (a field the estate added later) is shown under "Also in this outcome". The Data tab shows the outcome exactly | The resolver; the editor's completeness check (blocking at publish when a sample has unaccounted members) |
| **V6** | **A mismatch is named, never half-shown.** If a required binding doesn't resolve, or resolves to the wrong type, the view is not used: the card names the view revision and the pointer that failed, and shows the generic view. An optional binding that doesn't resolve shows the absence its block declares | The resolver; `workbench/view` v2 `outcome.mismatch` |
| **V7** | **States stay truthful.** Codes render through the view's value maps, each value a label and a tone (positive, neutral, caution, negative). A code the map doesn't list shows as itself, in the neutral tone. The run card (the run's state, OV3's fulfillment, disposition and pursuit) is drawn above the view and never by it, so no view can present a failed run as a success | The resolver; the turn layout (`turns.js`) |
| **V8** | **Reading runs nothing, and bytes are verified.** Rendering a view, previewing a draft and opening a document are reads that admit nothing (X2). A document's bytes are shown only when read through a published read with the viewer's own session and their SHA-256 equals the digest the outcome names (X3); Markdown documents render through the Ring 0 subset. A preview uses only the editor's own retained outcomes, and a view stores no outcome data | X2 and X3 (GCP plan); `policy/sfx-api` v4 `readArtifact` is a `const` GET; the views service reads conversations only under the editor's principal (W6) |
| **V9** | **Views are versioned data.** A view is stored content, validated on every write and read, every write conditional on its etag, every revision kept immutable. Publishing makes it live with no deploy; any revision can be restored; every card names the view and revision it was drawn with | `workbench/outcome-view` v1 and `workbench/view-revision` v1 in the content store's registry; the lifecycle in `src/server/workbench/views.js` |

## 3. How it fits the architecture

It reuses three patterns the site already has, so nothing in it is new in kind:

- **Page blocks.** A page composes blocks, each with a closed props contract (`contracts/content/blocks/*`), and the generator emits `block-types` and the `page-blocks` dispatch. A view composes primitives the same way: a view is to an outcome what a page is to its blocks.
- **Estate readings.** A reading takes one value from a validated API answer by a pointer and a closed projection (`src/lib/projection.js`), and refuses rather than guess. A binding is the same operation with a display format.
- **Articles.** An article body is Markdown through the Ring 0 subset (`src/lib/markdown.js`), where raw HTML never passes through. Prose replies and Markdown documents use the same function.

| Ring | What this plan adds |
|---|---|
| 0 | Classifying an answer (`src/lib/outcome.js`), resolving a view against an outcome into a display model (`src/lib/outcome-view.js`, pure, using `resolvePointer`), the views lifecycle (`src/server/workbench/views.js`: conditional writes, immutable revisions, publish and restore), digest verification of document bytes, and the Markdown subset and escaping as they are |
| 1 | `workbench/outcome-view` v1, `workbench/view-revision` v1, `workbench/primitives/*` v1, `workbench/input/view-save`, `view-publish`, `view-restore` and `view-archive` v1, `workbench/view` v2, `policy/workbench` v2 (bounds), `policy/access` v3 (VD3), and `external/sfx-api/artifact` v1 with `policy/sfx-api` v4 `readArtifact` (U16) |
| 2 | The views themselves (stored content, edited in the workbench), the primitive renderers (`src/views/workbench/outcome/*`), their styles, and the editor's script with its hooks file |

**Imports (G1).** The classifier and the resolver are pure and policy-free; their bounds are passed in. The views service lives under `src/server/workbench/` and receives the store and policy from `src/app.js`. The renderers are views, loaded by path. The artifact read is an operation of the API client in `src/sfx-api/`, imported only by `src/app.js` and injected. Nothing here crosses a line the guard draws.

## 4. Design

### 4.1 Reading an answer

| The answer | Kind | Shown as |
|---|---|---|
| A JSON object with a string `contractId` (pattern `^[a-z0-9]+(-[a-z0-9]+)*\.v[0-9]+$`), within the parse bounds | `outcome` | Its published view (4.5), or the generic view (4.6) |
| Other JSON (an object or an array without a contract) | `data` | The generic view, labeled "No contract named" |
| Anything else | `prose` | Markdown through the subset; plain text renders as paragraphs |
| A reply cut at the keep limit | `prose` | As kept, with "This answer was longer than the workbench keeps (64,000 characters)". A turn records the cut when it finishes (`replyOmitted`, VD6); a turn kept before that renders as kept |

The parse is `JSON.parse` on the kept reply, never `eval`, and the result must stay within `policy/workbench` v2: depth 32 and 2,000 members. Classification happens when the turn renders, from the reply already stored, so the stored conversation shape does not change.

### 4.2 A view

A view is one document per outcome contract, keyed by the contract id. This is the published view for the NVDA answer:

```json
{
  "contractId": "equity-market-price-evidence.v1",
  "name": "Equity price",
  "revision": 2,
  "state": "published",
  "outcomeStatus": { "pointer": "/disposition", "map": "dispositions" },
  "blocks": [
    { "primitive": "headline",
      "title": { "pointer": "/payload/symbol", "as": "text" },
      "subtitle": { "pointer": "/payload/exchange", "as": "code", "map": "exchanges" },
      "status": { "pointer": "/payload/marketState", "as": "code", "map": "marketStates" } },
    { "primitive": "figure", "label": "Price",
      "value": { "pointer": "/payload/observedPrice", "as": "currency", "currency": { "pointer": "/payload/currency" } },
      "time": { "pointer": "/payload/observedMarketTime", "as": "date-time", "encoding": "epoch-seconds" },
      "caption": [
        { "when": { "pointer": "/payload/marketState", "equals": "REGULAR" }, "text": "Live regular-market price" },
        { "when": { "pointer": "/payload/marketState", "in": ["PREPRE", "PRE", "POST", "POSTPOST", "CLOSED"] }, "text": "Last regular-market price" } ] },
    { "primitive": "facts", "rows": [
        { "label": "Exchange", "value": { "pointer": "/payload/exchange", "as": "code", "map": "exchanges" } },
        { "label": "Region", "value": { "pointer": "/payload/region", "as": "text" } },
        { "label": "Currency", "value": { "pointer": "/payload/currency", "as": "text" } } ] },
    { "primitive": "evidence", "label": "Where this came from", "items": [
        { "label": "Source", "value": { "pointer": "/payload/sourceAttribution", "as": "text" } },
        { "label": "Provider", "value": { "pointer": "/providerTestimony/providerId", "as": "id" } },
        { "label": "Binding", "value": { "pointer": "/providerTestimony/bindingId", "as": "id" } },
        { "label": "Native shape", "value": { "pointer": "/providerTestimony/nativeShape", "as": "id" } } ] }
  ],
  "omitted": [],
  "maps": {
    "dispositions": { "EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED": { "label": "Price resolved", "tone": "positive" } },
    "marketStates": {
      "PRE": { "label": "Pre-market", "tone": "caution" }, "REGULAR": { "label": "Market open", "tone": "positive" },
      "POST": { "label": "After hours", "tone": "caution" }, "CLOSED": { "label": "Market closed", "tone": "neutral" } },
    "exchanges": { "NMS": { "label": "Nasdaq Global Select" }, "NYQ": { "label": "New York Stock Exchange" } }
  }
}
```

The store adds the etag and who changed it when (the recorded actor, `identity/actor`). Every pointer resolves into the outcome; `contractId` is implicit; every other member is bound, so `omitted` is empty.

### 4.3 The primitive inventory (v1)

| Primitive | Shows | Binds |
|---|---|---|
| `headline` | The outcome's name line: kicker, title, subtitle and a status | `title`, `subtitle`, `status` (a code with a map); `kicker` is a label |
| `figure` | One prominent value, with its label, caption and time | `value` (number, decimal, percent or currency), `time`; `caption` is labels chosen by conditions |
| `status` | A row of labeled states | `items`: a label and a code with a map |
| `facts` | Label and value rows | `rows`: a label and a value in any format |
| `score` | A score with an optional grade; a gauge only when the view declares the scale | `value`, `grade`; `scale` (`min`, `max`) is optional |
| `table` | An array of objects as rows, up to the policy's row bound | `rows` (an array pointer); `columns`: a label, a pointer relative to the row and a format |
| `list` | An array of strings, as chips or bullets | `items` |
| `callout` | A note shown when its condition holds | `when`, `tone`; `text` is a label |
| `document` | An artifact the outcome names: name, type, size and digest, and its verified bytes in the reader | `id`, `digest`, `mediaType`, `bytes`, `name` |
| `evidence` | Where the outcome came from: sources, providers, bindings and digests | `items`: a label and a value |
| `markdown` | A string field through the Markdown subset | `value` |
| `section` | A titled group of blocks, one level deep | `label`, `blocks` |
| `nested` | An object in the outcome that names its own contract, drawn with that contract's view (depth 2), or generically | `pointer` |

**Formats** (closed): `text`, `code` (with a map), `number`, `integer`, `decimal` (places), `percent` (ratio or points), `currency` (a code, literal or by pointer), `date-time` (ISO, epoch seconds or epoch milliseconds), `date`, `duration` (seconds), `bytes`, `digest`, `id`, `principal` ("You" when it is the viewer's own), `boolean`.

**Conditions** (closed): `{ pointer, equals }`, `{ pointer, in }` and `{ pointer, exists }`. **Tones:** positive, neutral, caution, negative.

**Bounds** (`policy/workbench` v2): 40 blocks, 200 bindings, 200 entries per map, labels of 120 characters, callouts of 400, 100 table rows shown (the rest are counted and left to the Data tab), nested depth 2, a view of 64 KB, a document of 1 MiB.

### 4.4 Rendering a turn

1. The run card renders as today, from the stored result (V7).
2. The kept reply is classified (4.1).
3. For an `outcome`, the server reads the published view for its contract id from shared content. The policy defaults to zero cache seconds so the next request sees a publication on any server instance. The resolver checks required bindings (V6), formats values, evaluates conditions, applies maps (V7) and collects unaccounted members (V5). The validated display model reaches the view through `ctx.data` (X1).
4. The primitive renderers draw the model. They receive display-ready values and labels, never the outcome or the view.
5. The card shows two tabs: **View** (the model) and **Data** (the outcome, pretty-printed and escaped). Its footer names the view and revision ("Equity price r2"), with "Edit view" for those who may.

| State | Card |
|---|---|
| `view` | The view, and "Also in this outcome" when the outcome carries members the view doesn't account for |
| `generic` | The generic view; for editors, "No view for this outcome yet" with **Design a view** |
| `mismatch` | "Doesn't match its view (Equity price r2): a number was expected at `/payload/observedPrice`, and it is null", then the generic view |
| `prose` | Markdown through the subset |

### 4.5 Documents

A `document` block binds the artifact's id, digest, media type, size and name. The card shows them with **Read the report** and **Download**. Opening it reads the bytes through a published, run-scoped read under the viewer's own session (U16), checks their SHA-256 against the bound digest, and renders them in the reader panel: Markdown through the subset; plain text as text. An HTML page waits for the GCP plan's delivered-document class (GD12). Until U16 exists, the block shows the name, size and digest and says "The report's bytes aren't readable through the SideFX API yet" (X8). A digest that doesn't match shows nothing of the bytes and says what was expected and what was read.

### 4.6 The generic view

What every outcome gets until it has a view, and every `data` answer gets always. It formats by syntax and never guesses meaning:

- An object is a group headed by its humanized key (`observedMarketTime` reads "Observed market time"); depth beyond 4 is left to the Data tab.
- An array of objects is a table of its six most common keys; an array of strings is chips.
- A string that is a `sha256:` digest, a UUID or an ISO date-time gets that format; an `UPPER_SNAKE` string with at least one underscore is a code chip in the neutral tone (a plain uppercase word such as a ticker stays text); a long or multi-line string goes through the Markdown subset; anything else is text.
- A number is shown as written: an epoch time stays a number until a view declares its format. A boolean is Yes or No; null is "empty".

### 4.7 Managing views

Views are managed in the workbench, on the OV3 network page's **Views** tab, by people with the `views` role (VD3), which the access policy grants only with `workbench`. Every route sits behind the admin gate, and every post goes through the editor's pipeline (same-origin, content type, body limit, signed token, input contract).

| Path | Methods | What |
|---|---|---|
| `/admin/workbench/network/views` | GET | Every published view, and every contract seen in the editor's own conversations without one |
| `/admin/workbench/network/views/{contractId}` | GET, POST | The editor. POST intents: `save` (the draft), `publish`, `restore` (a revision), `archive`; each carries the etag it was read with, and a stale one is refused |
| `…/{contractId}/history`, `…/history/{revision}` | GET | Every revision, with who, when and the action; one revision; restore |
| `…/{contractId}?sample={turnId}` | GET | The editor previewing the draft against one of the editor's own retained outcomes (a read) |

The editor has three panes: the blocks (add, order, remove; each block's labels, bindings, formats, maps and conditions), the preview (the real renderer drawing the draft against a sample, at desktop or phone width), and the checks:

- **Blocking checks** cover the declaration contract, required pointers and types, labels for the codes seen in samples, and every unaccounted member in a sample (V5).
- **Warnings** identify a view with no headline and map entries that never appear in samples.

Publishing saves revision n+1 as published, writes the immutable revision, and every card for that contract renders with it from the next request. Without a script the editor is a schema-checked JSON form with the same checks; the script adds the block list, pointer picking from the sample's fields and the live preview, which is always the server's rendering (one renderer).

## 5. Invariants this plan changes

Five statements made today, or proposed by the GCP plan, read differently after this plan. Each is listed with what it becomes and the choice in section 9 it follows from; everything else in them stands as written. The W5 row takes effect with U16.

| Stated today | Where | Becomes | By | Carried by |
|---|---|---|---|---|
| "Past turns render from the store and never call the API" | workbench.md, "A turn's life", step 5 (W5) | A past turn's card renders from the store. Opening a document it names reads the document's bytes through a published read (no run) with the viewer's own session, verified by digest | VD4, U16 | `policy/sfx-api` v4 `readArtifact` (`const` GET); `external/sfx-api/artifact` v1; V8 |
| Every word shown "comes from a declaration read or a retained answer"; "the copy file holds the chrome's words only" (proposed) | X1, GCP plan | Also: a published outcome view, whose labels are an editor's declaration stored as content | VD1 | `workbench/view` v2 (the display model carries each label from the view) |
| Stored content is "articles, videos, authors, categories, media", edited at `/admin/content` | Architecture 3, the Ring 2 classification | Outcome views are stored content too, edited in the workbench with no commit and no deploy | VD1, VD8 | A new row in the classification; `workbench/outcome-view` v1 in the content store's registry |
| The admin roles are `content`, `leads` and `workbench` | `policy/access` v2; `identity/view` v2 | A fourth role, `views`, may change views. It is granted only with `workbench`, since every views route is inside the workbench and a preview uses the editor's own runs. The owner holds it | VD3 | `policy/access` v3 and `identity/view` v3, shared with the GCP plan's `operations` (GD6); the owner's entry in `src/policy/access.json` gains `views` |
| A finished turn keeps "a reply of 20,000 characters" | workbench.md (Limits, W7); `workbench/defs` v1; `policy/workbench` v1 (`retained.replyMaxChars` at most 20,000) | 64,000 characters for the reply and the summary, which share the bound in `service.js`, and a cut is recorded (`replyOmitted`). Replies already kept stay as kept, and every stored v1 conversation still validates (X10). A conversation's worst case grows from 2 to 6.4 million characters (50 turns) and is still one document | VD6 | `workbench/defs` v2 (`maxLength` widened, `replyOmitted` optional); `workbench/conversation` v2; `policy/workbench` v2 (maximum 64,000; the policy file sets 64,000) |

**Kept on purpose:**
- **The stored conversation.** A turn stores what it stores today; the outcome is classified when the turn renders, from the reply already kept (VD6 widens a bound and nothing else).
- **The CSP and the no-inline-style rule.** Renderers use classes only; a gauge's width is a `wb-w-*` class; documents render as escaped Markdown, so nothing is framed.
- **The state answer.** Views render on the server, into the page; `workbench/state` still carries no content.
- **Public pages.** Views exist only behind the admin gate; no public page reads them (H6).

## 6. Contracts

This plan and the GCP plan change the same workbench contracts. The versions below assume they land together; whichever lands second takes the next number for each contract it changes.

| Contract | New or changed | What it pins |
|---|---|---|
| `workbench/outcome-view` v1 | New declaration contract | Contract id, name, state, outcome status, blocks through the generated dispatch, omitted pointers with reasons, maps and declaration bounds |
| `workbench/view-record` v1 | New stored head in `views`, keyed by contract id | The declaration and its author, timestamp, action and published revision. An editor can save a new draft while the current published revision remains live |
| `workbench/view-revision` v1 | New, stored (collection `view-revisions`, key `<contractId>.<revision 6 digits>`) | An immutable snapshot after every write: action, who, when and the view |
| `workbench/primitives/*` v1 | New, one per primitive | Each primitive's declaration props (`$defs/declaration`) and display model (`$defs/model`) |
| `generated/outcome-primitives`, `generated/outcome-blocks` | New, generated | The primitive enum and the dispatch from `primitive` to its contract |
| `workbench/input/view-save`, `view-publish`, `view-restore`, `view-archive` v1 | New | Each post: token, intent, etag; `save` carries the view as JSON within the body bound |
| `workbench/view` v2 | Changed | A turn's `outcome` (kind, the display model, mismatch, Data text, the view's name and revision); the Views tab and the editor's data. Shared with the GCP plan's v2 |
| `workbench/defs` v2, `workbench/conversation` v2 | Changed (VD6) | `reply` and `summary` up to 64,000 characters; `replyOmitted`, the characters a cut left out. A widening and one optional member, so every stored v1 conversation validates (X10). Shared with the GCP plan's v2 |
| `policy/workbench` v2 | Changed | The bounds of 4.1 and 4.3, the view cache seconds, and `retained.replyMaxChars` up to 64,000 (VD6). Shared with the GCP plan's v2 |
| `policy/access` v3, `identity/view` v3 | Changed (VD3) | The `views` role, refused on an entry without `workbench`; the viewer's roles mirror the policy's. Shared with the GCP plan's `operations` (GD6) |
| `page-context` v9 | Changed | The page keys of the Views tab, the editor and its history, and the `$ref`s to `workbench/view` v2 and `identity/view` v3. Shared with the GCP plan's v9 |
| `query/workbench` v2 | Changed | `sample` (the turn an editor previews against) and the views notices. Shared with the GCP plan's v2 |
| `content/workbench` v2 | Changed | The new chrome words: the View and Data tabs, "Also in this outcome", the mismatch, the generic view, the Views tab, the editor and its checks. Shared with the GCP plan's v2 |
| `contracts/ui/workbench-views-hooks.json` | New (data, under `ui/hooks`) | The editor script's hooks (stage 3) |
| `external/sfx-api/artifact` v1; `policy/sfx-api` v4 `readArtifact` | New, once U16 is published | The bytes read: a `const` GET, a response bound, never retried |
| `observed/log-record` | Next version | Refuses view labels and bound values in log lines, as it refuses objectives and replies (W9) |

The manifest and the boundary registry gain their rows, and architecture section 7.2 gains a "Workbench views" row.

## 7. Stages

| Stage | What | Needs |
|---|---|---|
| **1. Answers render by kind** | Classify replies; Markdown through the subset; the generic view and the Data tab for every JSON outcome; the keep limit raised to 64,000 with the cut recorded (VD6) | Nothing upstream; no new storage. It fixes both 2026-11-12 answers (generically) and every Markdown reply |
| **2. Views** | The contracts, the store, the lifecycle, the resolver, the primitives and the display model; views authored as checked JSON with server-rendered preview; publish, history and restore; the `views` role | Stage 1 |
| **3. The visual editor** | The block list, pointer picking from samples, the checks panel, value-map editing, phone preview | Stage 2 |
| **4. Documents** | The artifact read, digest verification and the reader panel for Markdown; HTML pages through GD12 | U16; GD12 for HTML |
| **5. Estate-owned views** | VD1's later step: read the estate's presentation declaration first; the website's views become proposals through the governed chain | U18 |

## 8. Checks

- **The contract suite.** Every new contract is registered and enforced; the views' `examples` (the two views of section 4.2 and its MSFT counterpart) validate; the crawl renders every primitive from its contract's examples, every example outcome generically, and the mismatch state; every rendered class is styled; no log line carries a label or a bound value.
- **Guards (each pending the owner's approval, docs/testing.md):** a G3 extension, that every primitive and the generic view render hostile strings (`<script>`, `javascript:`, attribute breakers) escaped and inert; and the GCP plan's proposed G14 (bytes verified before display) extended to documents.

## 9. Design choices

Each choice follows from the request, an invariant or the architecture, so none is left to decide. The owner confirmed VD1, VD3 and VD6 on 2026-11-12.

| Id | Choice | Settled by |
|---|---|---|
| VD1 | **Views live in the website's content store now**, in a contract shaped so the estate could adopt it, and **with the estate later** (U18) | The request (manage the UX as data, now), and U18: the estate owns presentation declarations once it publishes them. The estate publishes none yet. Confirmed |
| VD2 | **A past turn uses the view published now**, named on its card | W10: a view is presentation, so improving one improves every answer of its contract. The data and its digest are the evidence, never change and stay one tab away; V9 names the view revision on every card |
| VD3 | **A new `views` role** manages views, granted only with `workbench`; previews use only the editor's own runs | What a view changes: editing one changes what every workbench user sees, while the `workbench` role reaches only the viewer's own runs (W6). The access policy gives each such power its own role. Confirmed |
| VD4 | **Documents are shown, not only downloaded:** Markdown and plain text in the reader through the subset, verified by digest; HTML pages through the GCP plan's GD12 | The request: the MSFT report "should have been displayed". V8 for the bytes. It waits on U16 |
| VD5 | **Every JSON answer without a view gets the generic view**, with **Design a view** for editors | W10: raw JSON is never the answer area, the failure this plan starts from |
| VD6 | **Replies are kept up to 64,000 characters**, and a cut is recorded on the turn | V5 (nothing silently dropped) and the evidence: the longest retained reply, 30,328 characters, is cut at 20,000 today. Confirmed |
| VD7 | **A nested object that names its own contract draws with that contract's view**, to the depth the policy allows (two) | V1 and V2: an object that names a contract is an outcome wherever it sits |
| VD8 | **Views are managed on the OV3 network page's Views tab**, with **Design a view** and **Edit view** on outcome cards for those with the role | VD3 and V8: the role goes with the workbench, and previews use the editor's own workbench runs. Editing beside what is edited is standard UX |
| VD9 | **Views render only in the workbench** | W6 (a person's runs are theirs) and H6 (public pages never vary by session). Public pages were not part of the request |

## 10. Upstream requests

These continue the GCP plan's numbering (U8–U15).

| Id | Request | Of | For |
|---|---|---|---|
| U11 | (Exists.) OV3's output carries the final capability's structured outcome, so V1 stops depending on parsing the reply | The GCP integration program's own units, through the estate | V1 |
| U16 | A published, run-scoped read of an artifact's bytes that a run's outcome names (artifact id and digest), under the caller's session; U8 generalized | sfx-api | Documents (4.5) |
| U17 | A published read of an outcome contract's JSON Schema by id | sfx-api | The editor's checks against the contract, not only against samples |
| U18 | Presentation declarations owned by the estate, read through the API, in this vocabulary or a mapped one | sfx-api, the estate | VD1's later stage |

## 11. Decision log

| Date | Entry |
|---|---|
| 2026-11-12 | Draft 1, after the owner's two runs showed JSON in the answer area and asked for "render visual shape of response based on UX outcome contract" as a foundational invariant, with the UX for any capability managed as data. |
| 2026-11-12 | **Owner decisions (draft 2).** VD1: views live in the website's content store now, in a contract the estate could adopt, and the estate owns them later (U18). VD3: a new `views` role, which the owner holds. VD6: the reply keep limit rises from 20,000 to 64,000 characters. Each as recommended. Checking them against the schemas and the code added what they carry: `identity/view` v3 beside `policy/access` v3, with the role granted only with `workbench`; `workbench/conversation` v2 beside `workbench/defs` v2; the summary, which shares the reply's bound; a cut reply recorded (`replyOmitted`), since `clip` cuts without a trace today; and the shared `page-context`, `query/workbench` and `content/workbench` versions, which section 6 had missed. Stage 1 also needs VD5. |
| 2026-11-12 | **Draft 3.** The owner asked where the ambiguity was that required these decisions. There was none: VD2, VD4, VD5, VD7, VD8 and VD9 each follow from the request, W10 or the architecture, and two of the alternatives offered contradicted the request ("text until a view exists" and "download only"). Section 9 now records each choice with what settles it, and stage 1 waits on nothing. |
| 2026-11-12 | **Merged with the GCP integration** (branch `gcp-merge`). This plan landed first, so the GCP integration took the next number for each contract both changed (section 6): `workbench/view` v3 (with `workbench/views-page` v2), `workbench/conversation` v3, `policy/workbench` v3, `policy/access` v4 and `identity/view` v4 (`views` and `operations`), `page-context` v10, `query/workbench` v3, `content/workbench` v3 and `observed/log-record` v5. `workbench/defs` v2 and `ui/hooks` v3 are this plan's. The views tab joins the OV3 network's one tab bar, and the answer is drawn below the run card, which keeps the run's declared outcome (V7) |
| 2026-11-12 | **No dependency on sfx-platform** (the owner: "We should have no dependency on "sfx-platform", period. Nothing in my request asked for that."). In section 10, U11 is the GCP integration program's own unit work, done through the estate (the GCP plan's section 11); U17 is sfx-api's alone; U18's presentation declarations are the estate's, published through the API (sfx-api). Section 1's two bases and VD1's basis now rest on this website's rules (W10, the GCP plan's invariant G) and on U18, with the product contract kept as a dated citation; the 2026-11-09 measurement keeps its date without a path. |
