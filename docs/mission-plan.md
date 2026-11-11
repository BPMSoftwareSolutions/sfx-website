# Close the Loop. Open the Mind.

**Mission implementation plan**

**Status:** Active. Phase 0 done except the owner items (P0.4 legal review, P0.6 deploy). Phase 1 built; the lens v1.0 draft awaits the owner’s review.
**Created:** 2026-11-10. **Owner:** Sidney Jones.
**Source:** the product-mission discussion of 2026-11-10. It is kept locally in `data/`, which git ignores, so this plan restates everything it relies on.
**Rules:** site work follows the [README architecture rules](../README.md#architecture-rules). Section 9 says how to keep this plan current.

---

## 1. Mission

**Make a foundational way of observing architecture teachable and operational across disciplines, and build demand for it through demonstrated capability.**

What we offer is the ability to see. Engineers and architects keep landing in unfamiliar client systems: different technologies, industries, constraints and histories. The method gives them one disciplined way to discover a system's boundaries, relationships, contracts, invariants, variability, volatility and contractual gaps. It lets the system's architectural character emerge from that evidence before anyone chooses a pattern.

It is not a pattern, a preferred architecture or a technology stack. It improves the quality of architectural perception *before* architectural decisions are made, so practitioners can apply their own engineering judgment more effectively.

**Signature:** *Close the Loop. Open the Mind.* A stable foundation for observation. An open field of architectural discovery.

**Two offers, kept distinct:**
1. **The method**, taught openly and independent of SideFX. Someone should be able to learn it even if they never adopt the platform.
2. **The capability, applied**: workshops, assessments, coaching and supporting tools. SideFX is one practical embodiment of the principles.

Keeping them independent strengthens demand for both.

**The path to demand:** Awareness → Experience → Evidence → Adoption → Demand.
1. Engineers encounter the lens through articles and videos.
2. They apply it to a real problem.
3. They discover gaps and possibilities they had overlooked.
4. They use it again across engagements.
5. Teams ask for workshops, assessments, coaching and tools.

Section 6 defines how each stage is observed.

**The proving ground: the Toptal network.**
- Its value isn't only its reach. It's the diversity of real engineering problems its members meet.
- Independent practitioners can apply the same lens to different systems (banking, manufacturing, SaaS) and document what they find. That is education and research at once.
- The lens's usefulness is experienced, not asserted. Practitioners' feedback improves how it is taught, without predetermining what they find.

**The contribution.** It is not a claim that nobody met these ideas before. Good approaches stay under-distributed for reasons unrelated to their value: institutional boundaries, academic language, weak teaching material. The contribution is to make the method clear, accessible, repeatable and useful: easier to encounter, learn, practice and evaluate than the fragmented ideas across systems science and architecture literature. P1.6 credits that lineage.

---

## 2. Mission invariants

The mission gets the same treatment as the code ([architecture.md](architecture.md)):
- **Invariants** stay stable and are hard to change.
- **Variability** is free to change: topics, formats, channels, cadence, offerings and pricing.

An invariant changes only through an owner decision recorded in the log (section 10). Where the website can enforce an invariant, it is a schema constraint (README rule 3). Otherwise it is a review check.

| ID | Invariant | Enforced by |
|---|---|---|
| **M1** | **The method is independent of SideFX.** It can be learned and applied without signing up or adopting the platform. SideFX appears in method material only as a clearly labeled embodiment. | The method-page contract (P1.1): method pages can't link to a page that hosts a lead form, except inside one labeled `embodiment` block. The open license (D2) |
| **M2** | **Every public claim carries evidence.** Numbers, quotes, customer references and capability claims are verifiable, or they aren't published. Illustrative material is labeled as illustrative. | The quote and stats contracts require an `evidence` record, and numeric mocks require a visible illustrative label (P0.5). Prose gets the review check in section 5.3 |
| **M3** | **Client confidentiality comes first.** Nothing published identifies a client or exposes a client's architecture without permission. | The observation-record contract has no identifying fields and requires a permission basis (P1.4). The owner reviews every report before it is published (P4.3) |
| **M4** | **Observation precedes characterization.** Every characterization cites the observations it rests on. Every decision cites the characterizations it rests on. | The observation-record contract: `basis` is required, non-empty, and must name existing entries (P1.4) |
| **M5** | **Demonstrations are verifiable.** Worked examples use systems whose evidence readers can inspect. | Review check (section 5.3) |
| **M6** | **Collaboration over broadcast.** Every lesson ends with an invitation to apply the lens and a place to discuss it, within confidentiality and community rules. | The articles contract requires a discussion link on every published article (P2.1) |
| **M7** | **Findings aren't predetermined.** We publish what practitioners found, including where the lens didn't help. | Review check; the cross-domain synthesis reports negative findings too (P4.4) |
| **M8** | **We close our own loop.** Every phase has observable exit criteria. Decisions are revisited against observed evidence every month. | The monthly loop review (L2) |

---

## 3. Decisions needed

Each decision blocks the items listed. Record outcomes in the decision log (section 10).

| ID | Decision | Recommendation | Blocks |
|---|---|---|---|
| D1 | **Name and home of the method.** `/method` today is "The SideFX Method": product principles with "In SideFX" asides and product calls to action. That conflicts with M1. | A new section with its own name (working path `/observe`). Keep `/method` as the product's principles, pointing to the lens as its foundation. Give the section its own path, feed and license, so it can move to its own domain later without rework | P1.1, Phase 2 |
| D2 | **License** for the method text, worksheet and record format. | CC BY 4.0, so practitioners can use the material with clients, with attribution | P1.8 |
| D3 | **The system for the Article 2 demonstration.** | An open-source system the author doesn't already know, so readers can check every observation. Use this website as a companion case. That needs excerpts of [architecture.md](architecture.md) published, because the repository is private | A2 |
| D4 | **Video on the site.** Embedding YouTube needs a CSP `frame-src` change, which is a policy-contract change. | **Decided 2026-11-10 by the owner's CMS requirements: embed.** Privacy-enhanced embeds (`youtube-nocookie.com`), with a link to the original video and the channel. The CSP gains exactly `frame-src https://www.youtube-nocookie.com` and `img-src https://i.ytimg.com`, explicit origins the HTTP policy contract permits; `policy/youtube-csp` keeps them tied to the publishing policy Partly superseded: figures are media images in Markdown (`![alt](media:<id>)`, alt text required), videos are embeds (D4). `discussion` and the glossary-term mark are not started; `embodiment` was done in Phase 1 |
| D5 | **The "50k+ product teams" stat and the quote attributed to an OpenAI staff engineer.** | Remove both now. Reinstate only with evidence that meets M2: the data behind the number, and written permission for the quote and its attribution | P0.1, P0.2 |
| D6 | **Illustrative content shown as fact** (appendix A). | Decide each item in the P0.3 audit. Default: remove or label | P0.3 |
| D7 | **Homepage positioning.** | Stay product-first, with a signature band that leads to the method. Revisit at the first quarterly loop review, once the signals show where demand comes from | P1.7 |
| D8 | **Email newsletter.** It needs an email provider: a new external boundary, consent records and a privacy update. | Later. The Atom feed, YouTube and the community cover Awareness until the loop review shows readers asking for email | none |
| D9 | **Community venue and rules.** Which Toptal community spaces host the discussions, and what their rules allow: self-promotion, links, client examples. | The owner checks the rules before A1 is published. Lead with discussion prompts, and link to articles only where the rules allow | P3.0 |
| D10 | **First offerings and pricing.** | Start with one workshop format and one assessment format. Set pricing before P5.1 is published | P5.1 |

---

## 4. Phases

```mermaid
flowchart LR
  P0["Phase 0<br/>Credibility"] --> GO{{"Outreach allowed"}}
  P1["Phase 1<br/>The method, stated"] --> P2["Phase 2<br/>Publishing system"]
  P2 --> P3["Phase 3<br/>First series<br/>A1 → A2 → A3"]
  GO --> P3
  P3 -- "engagement observed" --> P4["Phase 4<br/>Community and field evidence"]
  P3 -- "A2 published" --> P5["Phase 5<br/>Demand"]
  P3 --> L(("Monthly<br/>loop review"))
  P4 --> L
  P5 --> L
  L -. "decisions" .-> P3
```

| Phase | Goal | Starts when | Done when |
|---|---|---|---|
| **0. Credibility** | Nothing unverifiable is public | Now | Every claim in appendix A is evidenced, labeled or removed. The evidence contract is live, the legal pages are reviewed and production is deployed |
| **1. The method, stated** | Someone can learn and apply the lens from the site alone | D1, D2 | The method reference v1.0, glossary, record format, worksheet, lineage and license are live |
| **2. Publishing system** | Articles, lessons and discussions have a contracted home | D1 | The article index, block types, listing and feed are live, with every gate green |
| **3. First series** | Three articles, each with a lesson, a diagram and a discussion | Phase 0 and Phase 2 are done; D3 and D9 are decided | A1–A3 are published and the first loop review has been held |
| **4. Community and field evidence** | Practitioners record what the lens reveals, across domains | At least five practitioners have applied the lens in the Phase 3 discussions | Guidelines are live, three field reports from three domains are published, and the cross-domain synthesis is published |
| **5. Demand** | Teams can ask for workshops, assessments, coaching and tools | A2 is published (demonstrated capability) | The offerings page and engagement form are live, and inquiries are visible by offering and source |

**Running them together:**
- Phases 0, 1 and 2 can run in parallel.
- **No outreach** (community posts, videos, promotion) **until Phase 0 is done.**
- Phases 1 and 2 overlap: build each block type when the first page needs it.

**Item tags:**
- **[site]** a change in this repository.
- **[owner]** writing, recording, community work, legal review or a decision.

---

## 5. Work items

### 5.0 Phase 0: Credibility

| ID | Work item | Done when | Status |
|---|---|---|---|
| P0.1 | **[site]** Remove the "50k+ product teams" stat (`src/content/pages/home.json`, `stats` feature), unless D5 substantiates it. Hold the rest of the band ("∞ agents in the loop", "0 context lost") to the same standard. | The band shows only evidenced values, or the signature band replaces it (P1.7) | Done (`93dd35b`): band removed |
| P0.2 | **[site]** Remove the quote attributed to "Staff Software Engineer, OpenAI" from `home.json` and `customers.json`, unless the person has given written permission for that text and that attribution. | No quote is published without recorded permission | Done (`93dd35b`): removed from both pages |
| P0.3 | **[owner]** Decide each claim in appendix A (D6). **[site]** Apply the decisions, and update the README section "Before going public". | Appendix A has a decision on every row, and the content matches | In progress: unevidenced claims removed or reframed (2026-11-10); the owner reviews the remaining ambiguous wording |
| P0.4 | **[owner]** Counsel reviews `/privacy` and `/terms`. Confirm the legal entity for `legalName` in `src/content/site.json`. | The review is recorded in the decision log, and the pages are updated | Not started |
| P0.5 | **[site]** **Evidence contract (M2):**<br/>• `content/blocks/quote` v2 requires `evidence`: the kind (written permission or public statement), a reference, and the date it was verified. A public statement also needs its URL from the outbound-link allowlist.<br/>• `content/features/stats` v2 requires `evidence` for each value: a source reference or URL, and an as-of date.<br/>• Feature mocks that show numbers require a visible illustrative label. Today `/insights` says "illustrative data" only by convention.<br/>The evidence itself (an email granting permission, for example) stays outside the repository, and the reference is an opaque ID. The repository can then go public (D3) without exposing personal data. | An unevidenced quote or stat fails in the editor, in `npm test` and at startup. The contracts are registered (section 7) and every gate is green | Done: `content/evidence` v1 with quote v2 and stats v2 (`24c0ca8`); every product mock carries an "Illustrative" label from `messages` v4 (`f3848f2`) |
| P0.6 | **[owner]** Deploy with `scripts/deploy-container.ps1 -SkipInfra` and verify production. | `/healthz` reports the release build, and the changed pages are spot-checked | Done: CI deploys every push to main (first: `4b45c9d`, 2026-11-10); production serves that build on Azure Table storage |
| P0.7 | **[site]** **Finish applying architecture rule 9 (facts are variability)** to the fact collections the Phase 0 removal didn't need to touch:<br/>• Integrations: availability becomes a contracted field from a shared definition (available or planned), rendered generically, replacing the "Planned:" and "Would …" prose.<br/>• The integrations collection becomes 0..n, with an empty state as data.<br/>• Empty states use one shared contract definition and one renderer primitive; changelog-list and roles-list migrate to it (decided 2026-11-10, [test-analysis.md](test-analysis.md) section 4).<br/>• Audit every other content collection: `minItems` stays only where the count describes the page's structure, not the world.<br/>Done so far: changelog and careers are 0..n; the role-slug generator handles an empty source; stored leads no longer depend on the current roles list (`272d219`). | Making an integration available, or removing them all, is a data edit | In progress |

### 5.1 Phase 1: The method, stated

| ID | Work item | Done when | Status |
|---|---|---|---|
| P1.1 | **[site]** **A home for the method** (D1), at the working path `/observe`. Its pages (keys `observe-*`) are bound to a new page contract, `content/pages/method-page`. Method pages may not link to a page that hosts a lead form, except inside one labeled `embodiment` block (M1). The list of form pages is generated, so the rule tracks new forms automatically. | A product call to action on a method page fails CI and startup | Done: `/observe` and `/observe/worksheet` validate against `content/pages/method-page` v1. A product call to action, or a second embodiment block, fails CI and startup (mutation-tested) |
| P1.2 | **[owner]** **Method reference v1.0**, one page that states the lens:<br/>• The six facets (boundaries, relationships, contracts, invariants, variability, volatility) and contractual gaps.<br/>• The discipline of observation before characterization.<br/>• The loop: observe, characterize, decide, act, observe the evidence.<br/>• What the method is not: a pattern, a preferred architecture or a stack.<br/>• For each facet: a definition, the questions to ask, the evidence to look for, and the characterization traps.<br/>**[site]** Publish it with a method changelog. A published version never changes. | At least two practitioners have applied v1.0 to a system using only this page, before A1 is published | Done: v1.0 approved by the owner and published (2026-11-10) |
| P1.3 | **[site]** **Glossary**: `src/content/glossary.json` with contract `content/glossary` (term, definition, related terms; every term unique). A generated term list means articles can only link to defined terms. **[owner]** Writes the definitions. | Every term P1.2 uses is defined | Done: the glossary is part of `content/lens` (facet definitions plus terms, one source). The generated term list for articles comes with the rich-text term mark (P2.2) |
| P1.4 | **[site]** **Observation record format v1**, `contracts/method/observation-record/v1.json`. It is the method's working artifact:<br/>• Context without client identifiers: domain, kind of system, scale, constraints, and a permission basis (own system, public system or client-approved).<br/>• Observations, each tagged with a facet and its evidence, plus contractual gaps.<br/>• Characterizations, each with a `basis` of observation IDs.<br/>• Decisions, each with a `basis` of characterization IDs and the options they preserve or rule out.<br/>• Open questions, and the method version used.<br/>A custom keyword, like `x-uniqueBy`, checks that every `basis` ID exists. The schema is served at its `$id` URL, so practitioners can validate their own records. | A sample record validates and the schema is reachable at its `$id`. A characterization that cites nothing fails | Done: published at `/contracts/method/observation-record/v1.json`. The worked example validates against the standalone copy, and `x-refersTo` rejects a basis that cites a missing id |
| P1.5 | **[site]** **Practitioner worksheet**: a printable page that mirrors the record format, for use in a client session. | It prints cleanly on A4 and Letter, and the reference links to it | Done: `/observe/worksheet`, with print styles. Owner: check a printout on A4 and Letter |
| P1.6 | **[owner]** **Lineage**: credit prior work honestly; the contribution is teachability and operationalization. Candidates to read and cite: Parnas (1972) on decomposing by likely change; Conway (1968) on organizational and system boundaries; Meyer's Design by Contract; Löwy's volatility-based decomposition; Wiener on cybernetic feedback. **[site]** Publish it. | Every citation is checked against its source | Not started |
| P1.7 | **[site]** **Signature**: "Close the Loop. Open the Mind." as the section's hero, and a homepage band that leads to the method (D7). The band replaces the stats band if P0.1 removes it. | Live | Done: homepage signature band |
| P1.8 | **[site]** **License** (D2) on every method page and in the record format's description. | Live | Done: the lens footer, and the record format’s description |

**Approving v1.0 (P1.2).** Review `src/content/lens.json`:
- the five principles, the loop, and each facet’s definition, questions, evidence and traps;
- the glossary;
- the author credit ("Sidney Jones").

Then review the two pages, `/observe` and `/observe/worksheet`. Publishing is data edits only:
1. `src/content/lens.json`: `"status": "published"`.
2. `src/content/routes.json`: remove `"sitemap": false` and `"noindex": true` from both lens routes.
3. `src/content/navigation.json`: add the lens to the navigation.
4. `src/content/pages/home.json`: add the signature band (P1.7).
5. `src/content/pages/method.json`: point to the lens as the product method’s foundation (D1).

### 5.2 Phase 2: Publishing system

**Superseded 2026-11-10 by the owner's "Content Management & Distribution Requirements": the publishing system is a CMS** ([cms.md](cms.md)). Articles, blog posts, videos, authors and images are content in a store, managed in an authenticated editor at `/admin/content`, and published, updated or unpublished with no code change and no deploy. The plan below (articles as pages in the repository) is kept for its intent; each item's status says where the CMS covers it.

| ID | Work item | Done when | Status |
|---|---|---|---|
| P2.1 | **[site]** **Article index**: `src/content/articles.json`, contract `content/articles`. Each entry gives:<br/>• the page path (a registered route), series and part;<br/>• the published and updated dates, and the method version;<br/>• the diagram (a public asset, with required alt text);<br/>• the video and discussion links, both from the outbound-link allowlist. The discussion link is required once an article is published (M6).<br/>Title and description come from the route entry and are not repeated. | An entry that names an unregistered page, an unlisted outbound URL or a missing asset fails CI and startup | Superseded: the CMS article contract `cms/article` (path = permanent URL, dates, authors, topics, hero image, videos, SEO). Series and the M6 discussion link are not fields yet (they wait for D9) |
| P2.2 | **[site]** **New block types**, each a schema in `contracts/content/blocks/` plus a renderer (dispatch is generated):<br/>• `figure`: a public asset, with alt text and a caption required.<br/>• `video`: a link-out card with a local poster image (D4).<br/>• `discussion`: a prompt, the venue link and a confidentiality reminder.<br/>• `embodiment`: the one labeled place SideFX may appear on a method page.<br/>Rich text also gains a glossary-term mark. | Each renders CSP-safe and passes the class-coverage test | Not started |
| P2.3 | **[site]** **Article listing** at `/observe/articles`, built from the index and grouped by series. | Live | Done, as `/articles` (CMS listing: search, topics, categories, pagination) rather than `/observe/articles` |
| P2.4 | **[site]** **Articles feed** (Atom): a new endpoint in `policy/endpoints` v2. The feed is the serialization of a model that `observed/atom-feed` validates, and article pages link to it. | The feed validates in tests | Done: `/articles.xml`, `policy/endpoints` v2, its own contract `observed/articles-feed` |
| P2.5 | **[site]** **Social image per page**: `route` v3 adds an optional `ogImage` (a public asset). An article's diagram doubles as its social card. | Article pages emit their own `og:image` | Done in the CMS: each article's SEO image, else its hero image, is its `og:image` (no `route` change needed) |
| P2.6 | **[site]** **Diagrams from design tokens**: SVG templates in `designs/templates/` with `{{token:name}}` placeholders, generated into `public/img/` the same way the favicon is. | `generate.mjs --check` covers the diagrams | Not started |
| P2.7 | **[site]** **Navigation and footer** entries for the method section. | They validate against the route list | Done: Articles in the main navigation, Articles and Videos in the footer |
| P2.8 | **[site]** **Docs**: list the new contracts in the README layout and in [architecture.md](architecture.md) section 7.2. | Current | Done: README layout, architecture.md 7.2 and 8, cms.md |

### 5.3 Phase 3: The first series

**Definition of done for every article:**
1. **[site]** The article page cites the method version, includes its diagram with alt text, and links its glossary terms.
2. **[owner]** A 5–10 minute lesson on YouTube, with captions, chapters and a link back to the article. Its poster image is hosted on the site.
3. **[owner]** A discussion in the community venue (D9) inviting practitioners to apply the lens to a system they know, within confidentiality rules. Until P4.1 ships, the prompt carries a short version of those rules.
4. **[owner]** The discussion is closed out with a summary of what participants found, published with their permission. The summary feeds the loop review.
5. **Review before publishing:** every claim meets M2, the demonstration is verifiable (M5), and no finding is presented as a foregone conclusion (M7).

| ID | Work item | Done when | Status |
|---|---|---|---|
| P3.0 | **[owner]** Set up the YouTube channel or playlist and the community venue (D9). **[site]** Add their URLs to `src/content/outbound-links.json`. | The URLs are on the allowlist | Not started |
| A1 | **Close the Loop to Open the Mind** (foundational). Establish the lens, the distinction between observation and characterization, and how architectural insight emerges without presupposing implementation. Diagram: the loop around the six facets. A possible discussion prompt: "Think of the last system you joined. What did you characterize before you had observed it?" | Definition of done | Not started |
| A2 | **Before You Choose a Pattern, Observe the Architecture** (practical demonstration). Take an unfamiliar real system (D3). Expose its boundaries, contractual gaps, stability and sources of change, and show the characterization emerging from the evidence. Publish the full observation record (P1.4) as the worked example, respecting the project's license and trademarks.<br/>Companion case: this website. Four independent analyses mapped its boundaries, invariants, variability and contracts before the restructuring was decided ([architecture.md](architecture.md)). | Definition of done, and the record validates | Not started |
| A3 | **Architects Sell Optionality** (economic application). Show how discoveries inform decisions that preserve valuable future choices. Connect optionality to client outcomes without conflating it with the observational principle.<br/>Evidence from this site: once invariants were separated from variability, adding a lead form became one schema file plus its copy, where it had meant editing eight hand-copied lists. Content edits can no longer reach the security code. | Definition of done | Not started |

**Cadence:** about one article every three weeks, so each discussion runs before the next article is final. What one discussion surfaces can reshape the next article. That is the loop.

### 5.4 Phase 4: Community and field evidence

| ID | Work item | Done when | Status |
|---|---|---|---|
| P4.1 | **[owner]** **Contribution and confidentiality guidelines**:<br/>• what to share, and what never to share (client names, proprietary code, identifying detail);<br/>• how to anonymize;<br/>• the three permission bases;<br/>• the community's posting rules (D9).<br/>**[site]** Publish them. | Live before field reports are invited | Not started |
| P4.2 | **[owner]** **Field-report intake, manual first.** Practitioners share through the discussions or the engagement form (P5.2), and the owner curates. A structured submission form comes only if the loop review shows the volume needs one. | The first reports are received | Not started |
| P4.3 | **[site]** **Published field reports**: `src/content/field-reports/<slug>.json`. Each is a valid observation record plus publication metadata: contributor credit given with consent, and the domain. The listing is grouped by domain, showing different systems revealing different character under one lens. **[owner]** Reviews each report for confidentiality before it is published (M3). | Three reports from three domains are published | Not started |
| P4.4 | **[owner]** **Cross-domain synthesis**: what the lens revealed across domains, including where it didn't help (M7), and what the method should change. | Published, with the proposed method changes recorded | Not started |
| P4.5 | **[owner]** **New method versions from feedback.** Accepted changes become a new method version with a changelog entry. Records cite the version they used. | v1.1 or later, when warranted | Not started |
| P4.6 | **[owner]** *Optional:* a recurring live session where practitioners apply the lens together to an anonymized system, building a community of practice rather than an audience. | Decided at a loop review | Not started |

### 5.5 Phase 5: Demand

| ID | Work item | Done when | Status |
|---|---|---|---|
| P5.1 | **[owner]** **Offerings** (D10):<br/>• workshops: teaching the lens to a team;<br/>• assessments: an observation of a client system, delivered as an observation record, a characterization and decision options;<br/>• coaching: practitioners applying the lens in their own engagements;<br/>• tools: SideFX as one embodiment.<br/>**[site]** An offerings page, its copy held to M2 like everything else. | Live | Not started |
| P5.2 | **[site]** **Engagement form**: `contracts/lead-form/engagement` v1. Fields: name, email, company, offering, team size, how they heard (article, video, community, referral, search, other) and message. Storage, admin, the CSV export and the lead contract all derive from the form schema. | Inquiries appear in `/admin` and the CSV by offering and source | Not started |
| P5.3 | **[site]** **SideFX as embodiment**: product pages, `/method` included, point to the lens as their foundation. Method pages mention SideFX only inside `embodiment` blocks (M1). | The cross-links are in place | Not started |
| P5.4 | **[owner]** Point the Toptal profile and network at the method section and the offerings. | Updated | Not started |

---

## 6. Measuring the path to demand

We close our own loop (M8) without cookies, tracking scripts or stored IP addresses. The CSP stays as strict as it is, and the privacy page stays simple.

| Stage | Question | Signal | Source |
|---|---|---|---|
| Awareness | Are practitioners encountering the lens? | Article views, feed fetches, video views, discussion views | Page-view records (L1), YouTube Studio, the community venue |
| Experience | Are they applying it? | Worksheet views; discussion replies that apply the lens to a real system | Page-view records; the discussions |
| Evidence | Are they finding what they had overlooked? | Field reports received and published; "what did you find" replies | The owner's curation; `src/content/field-reports/` |
| Adoption | Do they come back to it? | Repeat contributors; practitioners citing a method version in their own work | Curation; the community |
| Demand | Are teams asking for help? | Engagement inquiries by offering and source; engagements won | `/admin` and the CSV export (P5.2); the owner |

| ID | Work item | Done when | Status |
|---|---|---|---|
| L1 | **[site]** **Page-view records**: one contracted, info-level structured log record per page view, with contract `observed/page-view`. Each record holds:<br/>• the path and status;<br/>• the referrer host, never the full URL;<br/>• the campaign (`utm_source`, `utm_medium`, `utm_campaign`), read through a new `query/campaign` contract.<br/>Nothing personal. The Log Analytics queries live in `scripts/analytics/`. **[owner]** Confirm production ships its logs to Log Analytics (App Service diagnostic settings). | The records validate in tests, and the funnel query runs against production | Not started |
| L2 | **[owner]** **Monthly loop review**, the first four weeks after A1 is published. Observe the signals and the discussion feedback. Characterize where the path works and where it leaks. Decide the next article, method changes and offerings, and record the decisions in section 10. Notes go in `docs/loop-reviews/<yyyy-mm>.md`. | Held every month | Not started |
| L3 | **[owner]** **Privacy page**: cover every new kind of data (page-view records, engagement inquiries, field-report contributors), with counsel review. | Done before L1 and P5.2 ship | Not started |

---

## 7. Contracts this plan adds

The mandatory rule applies to everything this plan builds. Each change below is registered in `contracts/boundaries.json` in the same commit (README rules 1–2). A changed contract is a new version (rule 7).

| Boundary | Contract | Change | Enforced by | Item |
|---|---|---|---|---|
| site-content | `content/blocks/quote` | v2: `evidence` required | runtime-data, editor-bundle | P0.5 |
| site-content | `content/features/stats` | v2: `evidence` per value | runtime-data, editor-bundle | P0.5 |
| site-content | numeric mocks (`content/features/dashboard-mock` and similar) | next version: visible illustrative label required | runtime-data, editor-bundle | P0.5 |
| site-content | `content/pages/method-page` | new (done): method independence (M1) | runtime-data, editor-bundle | P1.1 |
| site-content | `content/lens` | new (done): the lens, including its glossary | runtime-data, editor-bundle | P1.2, P1.3 |
| method-record (new boundary: server → browser) | `method/observation-record` | new (done); published at its `$id` (manifest `published`) | manifest-source (the worked example) | P1.4 |
| site-content | `content/blocks/embodiment` | new (done) | runtime-data, editor-bundle | P1.1 |
| site-content | `content/articles` | new (done): copy and share targets of the public CMS pages; the articles themselves are CMS content (`cms/article` and the other `cms/*` contracts, boundaries `content-storage-write` and `content-storage-read`) | runtime-data, manifest-source, editor-bundle | P2.1 |
| site-content | `content/blocks/`: figure, video, discussion, embodiment | new | runtime-data, editor-bundle | P2.2 |
| site-content | `content/pages/rich-text` | next version: glossary-term mark | runtime-data, editor-bundle | P2.2 |
| system-endpoints | `policy/endpoints` | v2 (done): articles feed, media and editor endpoints | runtime-data, manifest-source, editor-bundle | P2.4 |
| feeds | `observed/articles-feed` | new (done): the articles feed has its own contract; `observed/atom-feed` stays the changelog's | observed | P2.4 |
| rendered-pages | `route` | v4 (done): `collection` (a page that lists CMS content); no `ogImage` needed, since articles carry their own social image | manifest-source | P2.5 |
| site-content | field reports | `method/observation-record` plus publication metadata | runtime-data, manifest-source | P4.3 |
| lead-form-submission | `lead-form/engagement` | new form | runtime-validator | P5.2 |
| query-parameters | `query/campaign` | new | runtime-validator, observed | L1 |
| structured-logs | `observed/page-view` | new | observed | L1 |

---

## 8. Risks

| Risk | Mitigation |
|---|---|
| Outreach starts before Phase 0 and costs credibility with exactly the audience the mission needs | Phase 0 gates all outreach |
| The method reads as a SideFX sales funnel | M1, enforced by the method-page contract; the open license; nothing is gated |
| A community example exposes a client | The guidelines (P4.1); a record format with no identifying fields and a required permission basis; owner review before anything is published |
| Platform features get built before there is demand for them | Phase gates on observed engagement; articles as plain pages; manual intake first |
| Community rules restrict promotion | Settle D9 before A1; lead with discussion; link only where allowed |
| Production outpaces capacity: an article, a video and a diagram per lesson | One diagram drives the video's visuals; the article is the script; a three-week cadence |
| The work is read as claiming novelty | The lineage page (P1.6); the contribution framed as teachability and operationalization |
| New data is collected without privacy coverage | L3 ships before L1 and P5.2 |

---

## 9. Keeping this plan durable

- **Source of truth.** This file is the source of truth for the mission's implementation status. Update an item's status in the same commit that delivers it.
- **Status values:** Not started, In progress, Done (commit), Dropped (decision ID).
- **Stable IDs.** Item IDs never change and are never reused. New items take the next free number in their phase.
- **Decisions.** Record each one in the log with a date and never edit it afterward. A later decision supersedes an earlier one by referring to it.
- **Definition of done for [site] items.** An item is done only when its contracts are registered in `contracts/boundaries.json` and every gate listed in the README passes.
- **Invariants.** Changing a mission invariant (M1–M8) takes an owner decision in the log.
- **The source discussion.** Don't link to it: it lives in `data/`, which git ignores. Anything new from it belongs in this file.

---

## 10. Decision log

| Date | Decision | Notes |
|---|---|---|
| 2026-11-10 | Plan created from the product-mission discussion | D1–D10 open |
| 2026-11-10 | **D5 and D6 decided by the owner: remove every claim without evidence, now.** The stat and the quote are removed; illustrative content is removed or reframed (appendix A). | Owner directive |
| 2026-11-10 | **D1:** the independent method is **the Observational Lens**, at `/observe`. `/method` stays the product's principles and points to the lens as its foundation. | Owner decision |
| 2026-11-10 | **D2:** the method material (reference, worksheet, observation-record format) is licensed **CC BY 4.0**. | Owner decision |
| 2026-11-10 | **D7:** the homepage stays **product-first**, with a "Close the Loop. Open the Mind." signature band leading to the lens. Revisit at the first quarterly loop review. | Owner decision |
| 2026-11-10 | **P1.2:** Claude drafts the method reference v1.0 from the mission discussion; it stays unlisted (noindex, not in navigation or the sitemap) until the owner approves it. | Owner decision |
| 2026-11-10 | **Facts are variability** (architecture rule 9). A change in the facts must be a data edit, and removing content never removes the capability to publish it again: the room for optionality must persist. | Owner observation: removing claims needed code and contract changes in places, which showed a misplaced boundary. See [architecture.md](architecture.md), "Facts are variability" |
| 2026-11-10 | **Publishing system = CMS** (owner requirements "SideFX — Content Management & Distribution"): content is data in a store (Azure Blob), managed in an authenticated editor, published with no deploy. Phase 2 as written (articles as repository pages) is superseded; see [cms.md](cms.md). **D4 decided: embed** videos (privacy-enhanced) and link to the original and the channel. | Owner requirements |

---

## Appendix A: Claims audit

Public claims found in `src/content/` on 2026-11-10. This is the starting point for P0.3.

| Claim | Where | Proposed | Decision |
|---|---|---|---|
| "50k+" product teams | `pages/home.json` (stats) | Remove (D5) | |
| The quote "You'll probably build a better product…", attributed to "Staff Software Engineer, OpenAI" | `pages/home.json`, `pages/customers.json` | Remove unless written permission exists (D5) | |
| "∞ agents in the loop", "0 context lost" | `pages/home.json` (stats) | Remove with the band, or reword without a number | |
| "Now with agent-native workflows" | `pages/home.json` (hero) | Keep only if it is true of the product today | |
| "Built for the future. Available today." | `pages/home.json`, `pages/about.json`, `pages/customers.json` | Keep only if the product is available; otherwise invite design partners | |
| "Product, platform and regulated teams use SideFX…", the four use cases, and the "Customers" navigation item | `pages/customers.json`, `navigation.json` | Reframe as how teams *can* use SideFX, unless there are customers who can be named | |
| Eight changelog entries | `changelog.json` | Illustrative (per the README). Make them real, label them or remove them | |
| Three open roles | `careers.json` | Illustrative (per the README). Remove unless hiring | |
| The integrations list | `integrations.json` | Illustrative (per the README). Mark what's available and what's planned | |
| Product UI mocks: receipts, boards, threads, dashboards | Product pages, `/method`, `/insights` | `/insights` already says "illustrative data". Label every mock that shows numbers, and make the label a contract (P0.5) | |
