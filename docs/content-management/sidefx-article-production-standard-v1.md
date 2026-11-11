# SideFX Article Production Standard
## Close the Loop. Open the Mind.

**Version:** 1.0 — working editorial baseline  
**Purpose:** Produce a growing collection of distinct, useful articles while carrying forward what we learn about writing them.  
**Basis:** Sidney Jones’s approved integration article and the editorial corrections made while developing it. This document adds proposed production practices; it does not claim those practices are installed in the CMS.  
**Scope:** Editorial production, review, packaging, and learning. This is not another public article and does not replace the approved first article.

> Preserve the reader promise, the meaning, and the integrity of the reasoning. Let the subject, story, literary form, depth, and media vary.

## 1. Begin with the reader and the freedom the articles need

The reader is the consumer of this work. Before choosing headings or filling a template, ask:

**What needs to be able to change so this article serves this reader?**

An architect may need a detailed integration walkthrough. An engineer may need one concrete decision they can apply today. A client-facing consultant may need to understand what an architectural option makes possible. The same person may want a short field note on one occasion and a deeper exploration on another.

Allow the audience, subject, example, technical depth, length, opening, narrative form, media, and emphasis to vary. A new article should contribute a distinct discovery, application, or useful explanation—not merely exchange vendor names in an existing piece.

Then ask:

**What must remain dependable so that freedom improves the experience rather than weakens it?**

That is the first editorial loop to close. The shared standard protects the reader’s experience and the author’s meaning, not a fixed set of sentences or section headings.

## 2. Foundational editorial invariants

These are obligations to fulfill through writing and review, not headings to repeat publicly in every article.

| Invariant | What must remain dependable | What may vary |
|---|---|---|
| Reader promise | The title, summary, body, and ending serve a coherent reader need. The article delivers what its framing promises. | Audience, angle, title style, length, and depth. |
| Faithfulness of meaning | Preserve the author’s actual proposition. Do not introduce an unclaimed thesis and then argue with it. When teaching this lens, preserve its change-first sequence and repeated closures. | Voice, metaphors, storytelling form, and examples. |
| Concrete grounding | Give the reader a recognizable person, task, situation, or work problem. Abstract terms must connect to something the reader can follow. | Domain, project, consumer, technology, and scale. |
| Visible reasoning | Make clear what needs to change, what supports it, and why the resulting boundary, contract, or decision follows. Where the article claims a closure, identify the specific freedom it creates. | Number of closures, technical detail, and narrative presentation. |
| Honest evidence | Distinguish documented experience, illustrative scenarios, sourced claims, interpretation, and proposals. Never invent a client engagement, measurement, quotation, vendor behavior, or proven outcome. | Source types, evidence depth, and use of actual or illustrative cases. |
| Usable transfer | Leave the reader with something they can examine, try, or decide in their own work. Do not end with a slogan as a substitute for application. | Exercise, diagnostic question, next step, worked example, or technical procedure. |
| Readable delivery | Provide a coherent route through the material. Headings describe their sections; explanations carry meaning without relying only on a visual. Links and media refer to real, selected resources. | Layout, pacing, heading count, diagrams, images, code, and video. |

For an article teaching “Close the Loop. Open the Mind.”, the reasoning remains:

**Human or consumer need → needed variability → supporting invariants → boundaries and contracts → concrete freedom → another closure wherever the work reveals a need.**

The literary form is not fixed. A field note may explore one closure. A longer walkthrough may trace several. A short article does not need to reintroduce the entire philosophy to remain faithful to it.

## 3. A repeatable reading experience, not a repeated template

Use this as an internal story guide. Write public headings for the actual story.

### Enter a situation that matters

Put the reader near a person doing work, a product experience, or a decision with a consequence. Avoid beginning with an inventory of architectural vocabulary.

### Reveal what needs room to change

Make the uncertainty, evolving need, or bottleneck specific. What would the person or team like to do differently? Why does that matter?

### Establish what supports that freedom

Identify the stable obligations that make the desired variation dependable. Stay with the example long enough for the relationship to become clear.

### Show the next closure

Let responsibilities, boundaries, and contracts emerge from the relationship. Explain what they protect rather than merely naming them.

### Make the resulting option tangible

Say what can now change independently and what no longer needs to change alongside it. Show the check or observation that would establish whether this freedom is real. Keep proposed results distinct from measured ones.

### Follow the work and return the insight to the reader

Continue into another layer only when it adds a new discovery. End with a practical way to apply the reasoning—not an obligation to buy SideFX or adopt a particular technology.

These moves can appear in a first-person account, a project walkthrough, a compact field note, or a comparative explanation. They do not require identical openings, endings, section counts, or word counts. Do not invent complications merely to fill the guide.

## 4. Apply the standard to the first article

**Reference:** `close-the-loop-open-the-mind-integration-revision.md`  
**Article title:** Close the Loop. Open the Mind: A Foundation for Seeing Architecture  
**Evidence status:** Explicitly illustrative integration; no claim of a completed client engagement, verified vendor API behavior, or measured project results.

The article begins with someone needing to move work forward. Its Salesforce-to-Oracle example then gives the principle concrete places to operate. J.P. Morgan is an illustrative connected organization, not a source of invented API details.

| Part of the story | What varies | What supports it | What the closure makes possible |
|---|---|---|---|
| Customer-data mapping | Selected fields and source translation. | Customer identity, agreed meaning, and source traceability. | Revise compatible mappings without redefining the business record. |
| Waiting for external work | Delivery timing and the waiting experience. | Request identity and truthful status; accepted is not completed. | Explore queues, progress views, and notifications without redefining completion. |
| Storage bottleneck | Batch size, scheduling, and persistence strategy. | Outcomes correspond to actual storage, including partial failures. | Optimize persistence without teaching the screen about batch internals. |

The reusable lesson is the reasoning relationship. The company names, number of scenes, and exact prose are not the standard.

**Passage to retain as a positive example:** The waiting-screen scene makes a technical distinction matter to a person: someone needs to know whether their work went through. That is how an invariant becomes relevant before the article names a contract.

## 5. Close the production boundaries after the writing obligations are clear

The same person can perform several roles. These are responsibility boundaries, not a demand for a larger team.

| Boundary | Agreement | Freedom preserved |
|---|---|---|
| Reader brief → writer | Identify the reader, promise, specific situation, intended insight, and available evidence. Unknown details remain unknown. | The writer chooses how to tell the story. |
| Draft → editorial review | Preserve the proposition, show grounded reasoning, and distinguish evidence from illustration. Review by meaning, not keyword counts. | Voice, structure, length, and examples can change during revision. |
| Approved content → presentation | Render the approved content and chosen assets without silently changing its claims or source status. | Layout, typography, and placement can evolve. |
| Article → social post or video | Carry forward the central meaning and important qualifications. New unsupported claims are not introduced by shortening or adapting it. | Different channels can use different hooks, pacing, and formats. |
| Feedback → shared guidance | Record the observation, decide the scope of the lesson, approve the change, and make it an input to later work. | Improve the method without silently rewriting every article or turning one preference into a universal rule. |

A requirement such as “the example must be concrete” is not satisfied merely because the draft includes three vendor names. A writing contract needs editorial judgment alongside any mechanical checks.

## 6. The reusable article brief

Complete this before drafting. Keep it compact; do not make authors fill irrelevant fields just to satisfy a form.

```text
ARTICLE BRIEF

Working title:
Reader and situation:
Reader promise: After reading, the person should be able to...
Distinct contribution: What does this add beyond existing articles?

What needs room to change:
What must remain stable to support it:
Concrete scenario or observed work:
Source status: documented / illustrative / research-based / mixed
Evidence and important unknowns:

Expected closure or discovery:
Practical option or reader action:
Preferred form and depth:
Media that would genuinely help, if any:

Editorial standard version:
Relevant approved lessons:
Related articles, if any:
```

The expected closure is a starting hypothesis for the draft, not permission to invent a successful result. Research and writing can change the brief; record a material change to the promise rather than letting it drift unnoticed.

### Worked brief for the first article

**Reader and situation:** Engineers, architects, and client-facing practitioners working through changing integration requirements.  
**Reader promise:** Recognize and apply repeated closures between needed variability and stable support, then boundaries and contracts.  
**Distinct contribution:** Make “closing the loop” visible during the work, rather than treating it as a feedback step at the end.  
**What changes:** Mappings, delivery timing, user experience, and storage strategy.  
**What remains stable:** Customer identity, meaning, traceability, truthful status, and truthful storage outcomes.  
**Scenario:** The approved illustrative Salesforce-to-Oracle integration with a J.P. Morgan connection.  
**Evidence status:** Illustrative, not a client case study.  
**Reader action:** Take one proposed project change, identify its supporting obligations, and examine the boundary and contract that would protect them.  
**Form:** Narrative walkthrough with several concrete closures.  
**Media:** Optional; the current draft does not require an invented diagram, hero asset, or video.  
**Standard:** Version 1.0, including the lessons captured below.

## 7. Review the promise before preparing publication

Use pass, revise, or not applicable with a short explanation. For a pass on a substantive requirement, point to the passage that satisfies it. Do not substitute a numerical quality score for review.

| Review question | Evidence the reviewer should find |
|---|---|
| Does the article deliver its reader promise? | A clear connection between title, opening, main reasoning, and ending. |
| Is the author’s meaning preserved? | No substituted thesis, fabricated objection, or reversal of the change-first process. |
| Can the reader follow concrete work? | A person or consumer, a specific need, and enough project detail to understand the reasoning. |
| Is the relationship between variability and invariants visible? | Specific things that may change and specific obligations supporting that change. |
| Are the claimed closures useful? | An identifiable option, removed dependency, or addressed bottleneck—not just the words “boundary” and “contract.” |
| Are claims and examples honestly represented? | Sources for externally checkable claims where needed; illustrative and proposed outcomes not presented as observed results. |
| Can the reader apply something? | A meaningful next observation, question, decision, or exercise. |
| Is the delivered page usable? | Readable headings and paragraphs, working assets and links, and a checked rendering of the draft. |

Review is another closure: after meaning and evidence are settled, presentation can be refined without reopening the central claim. If a presentation edit changes that claim, return it to editorial review.

## 8. A consistent delivery package for the CMS

Use the CMS fields the user supplied. This package specification does not assert that additional CMS features or internal metadata already exist.

Each article handoff contains:

- Title, URL slug, Article/Blog post type, summary, and body in the CMS-supported Markdown.
- Category, lowercase hyphenated topics, and a selected author identity.
- Search/social title and description. Keep provided values within the form’s limits: 70 and 160 characters respectively.
- Hero image, alternative text, and social preview choice when assets are actually selected.
- Real associated YouTube video IDs when videos exist; use `::video[<YouTube id>]` only for an associated video. Images use `![alt text](media:<id>)` only with a real media ID.
- Indexing choice and draft/publication intention. Distinguish publication approval from publication being performed.

Retain the published slug. The supplied form states that it becomes frozen after publication.

No image or video is better than a fictitious asset reference. Multimedia is available variability, not a requirement to decorate every article.

Internally, retain the brief, source notes, standard version, applied lessons, review result, and approval record. These can be companion files until a deliberate CMS extension supports them; do not insert internal production notes into the public body.

The website article remains the main content destination. A Slack introduction, LinkedIn post, or YouTube companion can vary its presentation while preserving the article’s meaning and qualifications. External distribution still requires the applicable approval and channel rules.

## 9. Make learning an input to the next article

A useful correction should not disappear into the conversation where it happened.

For each reusable lesson, retain:

```text
LESSON RECORD

Observation:
Evidence or exact editorial correction:
Scope: this article / a particular article form / shared editorial standard
Change to make:
Why it serves the reader or preserves meaning:
Before-and-after example:
Review check:
Approval and version:
Where it is applied next:
```

### Initial lessons from this article’s development

These are editorial observations from this conversation, not claims about measured public readership.

| Lesson | Observation | Operational change | Review check |
|---|---|---|---|
| L-001: Begin with the person | A vocabulary-first opening did not represent the author’s process. | Draft from a consumer need and needed change before introducing boundaries and contracts. | Can the reviewer identify the person or consumer and the change before the abstraction takes over? |
| L-002: Stay in the work | Abstract explanation did not provide the concrete project experience the author wanted. | Use a coherent situation and follow its consequences. Avoid merely inserting technology names. | Does the example actually carry the reasoning? |
| L-003: Close loops in stages | Treating closure only as final feedback missed the method. | Show the invariant–variability closure, then boundary/contract closure, repeating where discoveries call for it. | At each claimed closure, what freedom becomes available? |
| L-004: Preserve the actual proposition | Earlier drafts and discussions substituted claims the author had not made. | Check the draft against the agreed reader brief and source meaning before polishing style. | Has the author’s premise been replaced, expanded without permission, or contradicted by an invented objection? |

Each new brief names the standard version and relevant lessons. Drafting instructions receive those inputs. Review checks against the same version. When an approved lesson changes shared guidance, retain the change and its reason, then use the updated guidance for subsequent work.

An observation does not need to become a new invariant. It may belong in the example bank, a specific article format, or one revision. That decision keeps the foundation focused while allowing learning everywhere else.

This is the operational requirement for recursive improvement. A future publishing automation must explicitly load approved guidance; it cannot be assumed to learn merely because a conversation happened. This deliverable establishes the guidance and records, not that automation.

## 10. Learn from use without confusing different outcomes

Retain evidence appropriate to the question being asked:

**Clarity:** Reader questions and passages that repeatedly need explanation.  
**Applicability:** Examples of readers applying the method to their own work.  
**Production:** Repeated revision causes and the effort required to reach an approved draft.  
**Presentation:** Where readers choose an overview, a deeper section, or a video, when those observations are available.  
**Distribution:** Which channels bring relevant readers, alongside—not in place of—evidence of usefulness.

Define targets after observing a baseline. Do not invent engagement results, numerical quality guarantees, or claims that a particular format has already improved comprehension.

One practical improvement cycle could be: readers struggle with storage details in a general article; preserve the central reasoning in the main story; move implementation detail into a linked technical companion; observe whether the new arrangement serves both audiences. The invariant is the article’s promise and meaning. Depth and packaging remain variable.

## 11. Reusable drafting instruction

```text
Use the SideFX Article Production Standard and the supplied article brief.

Start with the reader or consumer and what needs room to change. Explore
which foundational invariants support that change. Let boundaries and
contracts emerge from the relationship. Where the article teaches repeated
closure, show the specific freedom created at each stage and continue only
where the work reveals another useful discovery.

Use concrete project work. Preserve the author's actual proposition and the
status of each example or claim. Do not invent client experiences, outcomes,
metrics, source claims, vendor behavior, media IDs, or completed publication.

Keep the meaning, reader promise, grounding, and evidentiary integrity stable.
Vary the opening, story, depth, length, headings, and media to serve this brief.
Do not turn the internal reasoning guide into identical public headings.

Apply the approved lessons supplied with this brief. Finish with a practical
transfer of understanding to the reader. Review the result against the same
standard version before producing the CMS package.
```

## 12. What is closed now

We have a defined area of variability, supporting editorial obligations, a flexible reading progression, handoff agreements, a reusable brief, review checks, a CMS package, and a route for lessons to enter later production.

This standard and its companion templates are working files. They have not been installed into the website, connected to analytics, or used to publish content. Publication and changes to the shared standard remain deliberate editorial actions.

**The standard protects what makes the writing useful. It does not require the writing to repeat itself.**
