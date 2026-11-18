# SideFX Learning Studio

**Design draft 0.4 · 2026-11-18 · DRAFT_NOT_ADMITTED**

[Open the design review](index.html), [start in Workbench Projects](projects.html), or [open the learning catalog](workbench.html). The HTML opens directly from this checkout.

## How Learning Studio fits

**Projects → Learning Studio → Learning catalog.** The project page keeps its composer and conversations and adds a Learning section that links the catalog. Learners develop principal-level judgment by tracing real code, reasoning about service failures, and building evidence for reversible modernization decisions.

Every screen is the Workbench's own shell and stylesheets (`public/css`), rendered from this folder's data; Projects and the project page are the app's own page modules. The studio uses the Workbench's page head, section tabs, cards, notes, badges and buttons; `learning-studio.css` adds what the Workbench has no piece for (the source viewer, answer options, text boxes, disclosures and the step comparison) with the Workbench's font sizes and color tokens. The sidebar, breadcrumbs, command palette and phone drawer reach the same pages, and every action works without a script.

| Screen | Learner task |
| --- | --- |
| [Catalog](workbench.html) | Choose the principal path, a course or a practice activity. |
| [Principal engineering](path.html) | Inspect five progression stages, seven competencies and seven required demonstrations. |
| [Spring Bootcamp](course.html) | Browse nine modules and 36 lessons with principal pressure, evidence requirements and pinned source. |
| [Lesson 04.2: Explore](lesson.html) | Inspect eight Java and Spring terms in the pinned source. |
| [Predict](predict.html) | Predict what a private annotated helper changes, then check. |
| [Compare](compare.html) | Read both paths whole, step by step; the step where they diverge is marked. |
| [Explain](explain.html) | Explain the commit and the uncertain remote outcome from memory. |
| [Check](assessment.html) | Defend a review conclusion and name the proof a reviewer needs. |
| [Incident clinic](incident.html) | Separate what was reported, what is uncertain and what the customer is promised, across three real cases. |
| [Modernization lab](modernize.html) | Compare four options and five evidence gates for one account-history read. |
| [Capstone review](review.html) | Read the seven artifact requirements and mark which of the eight review dimensions a proposal covers. |

## Design sources and delivery boundary

- [Principal engineering path](PRINCIPAL-PATH.md), [Spring Bootcamp course](COURSE.md), [capstone assignment](PRINCIPAL-CAPSTONE.md) and [reliability cases](RELIABILITY-CASES.md) hold the teaching design.
- [Integration handoff](INTEGRATION.md) describes navigation, delivery boundaries and implementation acceptance. The [v0.2 design rationale](DESIGN.md), [v0.2 screens](index-v0.2.html) and [v0.3 screenshots](preview-v0.3/) remain for reference.
- [Draft contracts](contracts/) cover the view, the activity data and the browser observations; [screen facts](screen-facts.json) list what each screen shows. [View metadata](studio-view.json) records the routes, the lesson's tabs and the source revisions.
- The [activity data](activities.json) quotes the pinned Spring source exactly, with its path, line numbers and commit; it was checked against the source on 2026-11-18, and the incident cases against their cited sources.

The preview uses a sample Workbench session. Exercise answers and notes are not kept, the conversation composer has submission disabled, and the capstone checklist records coverage only. In the app the server draws an exercise's feedback; in this static preview `learning-studio.js` stands in for it. Delivery will require authorized learner records, governed evaluation and runtime evidence through established SideFX boundaries.

## Rebuild and check

From the `sfx-website` root, with Node; the third command uses Python Playwright and `jsonschema`.

```powershell
node designs/learning-studio/scripts/render-design.mjs
node designs/learning-studio/scripts/verify-design.mjs
python designs/learning-studio/scripts/observe.py --browser 'C:/Program Files/Google/Chrome/Application/chrome.exe'
```

The structure check confirms the Workbench page head, the lesson's tab bar and the tab its forms carry, no inline style, the Workbench's font sizes and color tokens, and the declared divergence. The browser check opens all eleven screens at 320, 390, 900 and 1440 pixels and measures each page head against the Workbench's own pages; without a script it checks every screen for inline styles at 390 pixels, tabs through the lesson's tabs and walks from the catalog to Compare. It writes [observed results](preview-v0.4/observed.json) and [screenshots](preview-v0.4/).
