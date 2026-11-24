# SideFX Learning Studio

**Design draft 0.9 · 2026-11-18 · DRAFT_NOT_ADMITTED**

[Open the design review](index.html), [start in Workbench Projects](projects.html), or [open the learning catalog](workbench.html). The HTML opens directly from this checkout.

The SRE Dashboard preview shows how the Studio hosts a workspace declared in JSON. [SRE Dashboard integration](SRE-INTEGRATION.md)

[Read the approval method in the source reader](source/WorkbenchService.java.html#L80), [open the pinned README](source/README.md.html), or [compare the language examples](source/examples.html). Course links, the lesson excerpt and test citations all lead to the in-app reader. The lesson's annotated terms still open its source inspector.

Hover or tap a code term to see what it means. From the keyboard, focus a code block, press **F2**, and use **Left** or **Right** to move between terms. **Escape** closes the tooltip. The same glossary feeds the reader, lesson excerpts, code reveals, Markdown code fences and Analyze Code. [Tooltip data](code-hints.json)

Use **Reveal code** next to the explanation on [Predict](predict.html), in each lane on [Compare](compare.html#step-4), under review criteria on [Explain](explain.html), and on [Check](assessment.html). The code opens beside the reasoning without leaving the page. Each pinned excerpt identifies its original lines and links to them. Hypothetical refactors and proposed tests are labeled as examples.

Open **Reveal flow** under a module's outcome to see one animated diagram of the system its investigations act on, then pick an investigation to follow its path. [The diagram standard](../sidefx-learning-studio-enterprise-v04/DIAGRAMS.md)

Open [Analyze code](source/WorkbenchService.java.analysis.html) from the source reader to investigate `WorkbenchService.approve()`. Explain traces the protocol, Code smells gives you a claim to investigate, SOLID describes where each principle applies, Quality shows what the tests cover and what evidence is still missing, and Refactor compares three options. The preview uses an authored investigation tied to the pinned source. Files without a published investigation show an unavailable state and remain readable.

## How Learning Studio fits

**Projects → Learning Studio → Learning catalog.** The project page keeps its composer and conversations and adds a Learning section that links the catalog. Learners develop principal-level judgment by tracing real code, reasoning about service failures, and building evidence for reversible modernization decisions.

Every screen is the Workbench's own shell and stylesheets (`public/css`), rendered from this folder's data; Projects and the project page are the app's own page modules. The studio uses the Workbench's page head, section tabs, cards, notes, badges and buttons; `learning-studio.css` adds what the Workbench has no piece for (the source viewer, answer options, text boxes, disclosures and the step comparison) with the Workbench's font sizes and color tokens. The sidebar, breadcrumbs, command palette and phone drawer reach the same pages, and every action works without a script.

| Screen | Learner task |
| --- | --- |
| [Catalog](workbench.html) | Choose the principal path, a course or a practice activity. |
| [Principal engineering](path.html) | Inspect five progression stages, seven competencies and seven required demonstrations. |
| [Spring Bootcamp](course.html) | Work through 36 source investigations across nine modules. Each names evidence to bring back. |
| [Lesson 04.2: Explore](lesson.html) | Read the pull request and inspect the pinned approval code, JDBC update and status projection. |
| [Predict](predict.html) | Pick the observation that distinguishes a successful autocommit statement from an explicit commit. |
| [Compare](compare.html) | Evaluate four connection profiles and five race or failure schedules. |
| [Explain](explain.html) | Reconstruct what another connection and the remote service can observe. |
| [Check](assessment.html) | Interpret the current tests, compare three implementation choices and propose a discriminating fixture. |
| [Incident clinic](incident.html) | Separate what was reported, what is uncertain and what the customer is promised, across three real cases. |
| [Modernization lab](modernize.html) | Compare four options and five evidence gates for one account-history read. |
| [Capstone review](review.html) | Read the seven artifact requirements and mark which of the eight review dimensions a proposal covers. |

## Design sources and delivery boundary

- [Natural Technical Instruction](WRITING.md) is the writing and editorial review standard for every course.
- [Principal engineering path](PRINCIPAL-PATH.md), [Spring Bootcamp course](COURSE.md), [capstone assignment](PRINCIPAL-CAPSTONE.md) and [reliability cases](RELIABILITY-CASES.md) hold the teaching design.
- [Integration handoff](INTEGRATION.md) describes navigation, delivery boundaries and implementation acceptance. The [v0.2 design rationale](DESIGN.md), [v0.2 screens](index-v0.2.html) and [v0.3 screenshots](preview-v0.3/) remain for reference.
- [Draft contracts](contracts/) cover the view, the activity data and the browser observations; [screen facts](screen-facts.json) list what each screen shows. [View metadata](studio-view.json) records the routes, the lesson's tabs and the source revisions.
- The [activity data](activities.json) quotes the pinned Spring source exactly, with its path, line numbers and commit; it was checked against the source on 2026-11-18, and the incident cases against their cited sources.
- The [teaching material](studio-material.json) supplies the investigations, review case, failure schedules, source references and practice inputs. Those schedules give predicted outcomes. The lesson links to the repository tests and states the interleaving or fault each test actually exercises.
- The [source reader profile](source-reader.json) maps each language to its grammar, tab stops and token categories. Java, Python, JavaScript (Node.js), TypeScript, Go and C# have rendered examples. The preview also supports YAML, JSON, shell, SQL, XML, CSS and properties. Markdown renders as a document, including highlighted code fences where a grammar is available.
- [Lesson code references](lesson-code.json) bind each answer and comparison lane to the specific excerpts it needs. The renderer validates every range against the pinned file and colors all excerpts with the source reader's grammar.
- The [analysis specimen](code-analysis.json) reuses the lesson's source references and adds a proposed managed collaborator, evidence limits and a seven-dimension comparison.

The preview uses a sample Workbench session. Exercise answers and notes are not kept, the conversation composer has submission disabled, and the capstone checklist records coverage only. In the app the server draws an exercise's feedback; in this static preview `learning-studio.js` stands in for it. Delivery will require authorized learner records, governed evaluation and runtime evidence through established SideFX boundaries.

## Rebuild and check

Run from the `sfx-website` root with Node and the pinned Spring revision present in the sibling `sfx-springboot` checkout. The browser check uses Python Playwright and `jsonschema`.

```powershell
node designs/learning-studio/scripts/render-design.mjs
node designs/learning-studio/scripts/verify-design.mjs
python designs/learning-studio/scripts/observe.py --browser 'C:/Program Files/Google/Chrome/Application/chrome.exe'
```

The browser check opens the lesson screens and Analyze Code at 320, 390, 900 and 1440 pixels. It checks hover, touch and keyboard tooltips, the in-app source links, the local decision draft and code disclosures without JavaScript. It writes [observed results](preview-v0.9/observed.json) and [screenshots](preview-v0.9/).

The build reads only the files named by the course and the test references at the pinned Git commit. It checks that lesson excerpts agree with those bytes. The preview uses Prism 1.30.0 grammar components at render time. The MIT license and npm package integrity are recorded with the [vendored components](scripts/vendor/).
