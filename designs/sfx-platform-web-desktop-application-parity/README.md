# One navigation, two apps (design)

A design that never ships. It shows how sfx-platform's web app and desktop app navigate as one, and how a check keeps them from drifting. It is built on the [workspace layer](../workspace-layer/README.md) and holds no code of its own: its screens, block types and words are JSON under draft contracts. sfx-platform builds the shell from this design in its own source. Nothing here reads, imports or runs sfx-platform, and sfx-platform takes nothing from here (AGENTS.md rule 8). sfx-platform's files are named below as text only.

## What today shows

Read from sfx-platform's source at `3c86b5b` on 2026-12-06 and kept in [data/today](data/today). The check holds today's two apps to the one navigation on three pages (Explorer's live circuit, its experience, and Ontology's findings), and 19 of 182 cells hold.

- **The web has no shell.** The console's header links to Home, Explorer and Ontology. Projects, Providers, Build, Services and Workspace can't be reached. There's no command palette, no account menu and no theme in the bar. Ontology draws a second brand bar of its own and has no link back to Explorer. The only way out is the browser's Back.
- **The desktop has the better shell, but not all of it.** It has a rail of seven places, a command box (Ctrl K), a status bar, and a sign-in sheet over the shell. But it has no Back or Forward, no addresses and no theme, and its window title never changes. Ontology still draws its own bar inside the desktop's, so there are two brand bars.
- **The experience is reached two different ways.** The switch to it sits in the console's own bar, and back on the experience's own top row. Both apps label its link "Live experience", where [the integration plan](../../docs/capability-experience-integration.md#2-the-experience-switch) names it "Experience". The experience's crumbs start at The estate, not at Explorer.
- **The run strip already matches.** Both apps draw one run strip over the console and the experience: Run it, the objective, Replay, Pause, Step, the track of the run's steps, Speed and Live, with the live channel and its lag. The experience keeps the console's run and clock. The strip also has its own Light or dark button, a third theme control beside the experience's top row and none in the bar.
- **The experience can be exported from its own top row.** Its playback, as JSON tied out against the contracts and the run's evidence, or as a PDF.
- **The two apps disagree on most words.** The title, the bar, the account and the status line differ between the apps and between pages.

## The design

- **One navigation, said once.** [data/navigation/navigation.json](data/navigation/navigation.json) is the whole shell: the five bar slots, the seven places with their sections, addresses, labels and glyphs, the trail, the status bar, the palette, 13 commands with their keys, the session, the theme and the phone's tabs. Both apps draw their shell from it. Flip a page between Web and Desktop, and only the frame changes.
- **The desktop's shell leads; the web's addresses come the other way.** The web takes the desktop's bar, rail, status bar and sign-in sheet. The desktop takes the web's addresses, Back, Forward and Copy link, and `sfx://` links open the same page.
- **Nothing is nested.** A page draws no bar or section panel of its own. The shell draws the open place's sections beside the rail, so every place is one click from every other in both apps.
- **A place watched two ways has views, and the shell draws the switch.** Explorer has two views: Live circuit (`/circuit/explorer`) and Experience (`/circuit/experience`). Each is its own page with its own address. The switch between them, "How to watch it", stands in the trail row on both pages, with the open one lit. That is the integration plan's switch, moved out of the console's own bar because the shell replaces that bar. From the console, Experience opens the open capability's UI/UX contract; with nothing chosen, the experience plays the run.
- **The run strip stays, the same on both views.** It stands under the trail row on Live circuit and on Experience, in both apps, with every control it has today, in the same order. The navigation names its controls, and the check holds the strip as one more fact. The run and its clock carry across the switch. Its Light or dark button becomes the bar's one theme control. Here the strip plays run 321bffd5 from its own timeline, as the [capability experience](../capability-experience/README.md) keeps it. Each mark is a step where it began, and opens that step in the console where this design holds the capability's circuit. The experience keeps its Export row (Export experience playback, Export PDF) at the head of the run.
- **A client adds only its frame and its carriers.** [data/shells](data/shells) says, for each app, how it carries the address, session, workspace, theme, tabs, menu, keys, files and layout. It also holds the one account-menu item only that app offers: Get the desktop app on the web, Check for updates on the desktop. The desktop's application menu holds the navigation's commands and the system's roles, nothing else.
- **Drift is a red check.** The shell's block types mark every fact they draw with `data-pp-*` attributes. [scripts/parity.mjs](scripts/parity.mjs) reads those facts back from each page in each app's frame and holds them to what the navigation says. The facts are the title, bar, places, sections, trail, the switch, the run strip, every command where it lives with its keys, theme, account, status bar and sign-in sheet. Today's apps fail the check. This design's pages pass it in both frames: 182 of 182 cells.
- **Icons are the guides.** Every place, section, command and status wears one of the app's glyphs, named on hover and keyboard focus. No two places or sections share a name or a glyph, and the check fails if they do.

The shell is drawn on two pages first: Explorer at a capability's scenario circuit (the [capability console](../capability-maintenance/README.md)'s own blocks and documents, by reference) and Ontology at its review on the circuits. Every other place and section stands as its head until you confirm those two.

**Ontology is one page: its review, on the circuits.** Its eleven sections (Findings, Semantic graph, Declarations, Classification, Provider identity, Relationships, Vocabulary, Generations, Consistency, Quality trends, Change sets) are gone. Each is now a view or a lens of the [circuit maintenance](../circuit-maintenance/README.md) design, reached narrow and deep from the review (the screens moved there are listed in its README). The shell holds that design's own workbench in a frame at `/circuit/ontology`. The frame is opened at its review, without the workbench's own brand or theme control, and takes the shell's theme as it changes. That design's own server draws it, started beside this one ([the layer's `beside`](../workspace-layer/contracts/layer.draft.schema.json)). Nothing of it is copied here. Today's two apps still show the eleven sections, so they are no rows of the check.

Explorer's experience is drawn whole, by the [capability experience](../capability-experience/README.md)'s own block types from its own documents. That is a fourth folder of block types; the workspace layer's contract allows eight (`blocks`, `maxItems`). You made that call on 2026-12-06.

## Run it

```
node designs/sfx-platform-web-desktop-application-parity/scripts/check.mjs            every check, in seconds, no browser, no estate, nothing of sfx-platform read
node --watch designs/sfx-platform-web-desktop-application-parity/scripts/serve.mjs    http://127.0.0.1:4188/designs/sfx-platform-web-desktop-application-parity/  (fixture data, no sign-in)
node designs/sfx-platform-web-desktop-application-parity/scripts/parity.mjs [--check] lay the pages, the identity map, the menu and the matrix out again from the data
```

## The screens

| Screen | What it draws |
|---|---|
| [The shell](http://127.0.0.1:4188/designs/sfx-platform-web-desktop-application-parity/workspaces/shell) | The one shell on any page (`page=explorer`, `page=explorer-experience`, `page=ontology`, `page=projects-tasks`, and so on), with the run strip over both of Explorer's views. It is drawn in the web's browser frame, the desktop's window with its application menu, both side by side, or a phone with the places as tabs and the sections as chips. Over the shell can stand the command palette, the account menu, the keyboard shortcuts, or the sign-in sheet when signed out. |
| [The parity check](http://127.0.0.1:4188/designs/sfx-platform-web-desktop-application-parity/workspaces/parity) | How many cells hold, drift or are missing, then every navigation fact as a row, with each app's three observed pages as columns. It shows today or as designed. Hovering a cell shows what the navigation says, what the page shows, and where in sfx-platform it was found. |

## The documents and their contracts

| Document | Contract | Written by |
|---|---|---|
| [data/navigation/navigation.json](data/navigation/navigation.json) | [navigation.draft.schema.json](contracts/navigation.draft.schema.json) | By hand: the product's one navigation |
| [data/shells/web.json](data/shells/web.json), [desktop.json](data/shells/desktop.json) | [shell.draft.schema.json](contracts/shell.draft.schema.json) | By hand: each app's frame and carriers |
| [data/today/web.json](data/today/web.json), [desktop.json](data/today/desktop.json) | [observed.draft.schema.json](contracts/observed.draft.schema.json) | Read from sfx-platform's source as text, each fact with the file it was found in |
| [data/surface/surface.json](data/surface/surface.json) | [surface.draft.schema.json](contracts/surface.draft.schema.json) | By hand: the design's own words and the pages the check observes |
| data/surface/pages.json, select.json, menus.json, strip.json | [surface.draft.schema.json](contracts/surface.draft.schema.json) | scripts/parity.mjs, from the navigation, the shells and the run's timeline |
| [data/drift/drift.json](data/drift/drift.json) | [drift.draft.schema.json](contracts/drift.draft.schema.json) | scripts/parity.mjs, from the navigation, today's records and this design's pages |

The observed contract is the one the build uses too: sfx-platform's observation helper records the same facts from each app's real pages under it, and holds them to the navigation.

## What it costs

- The navigation is 14 KB, each shell 2 to 4 KB, and the laid-out pages 15 KB. Nothing grows with the estate: a place or section is about 300 bytes in the navigation and 600 in the pages.
- The run strips are 31 KB: one for each capability the console or the experience can open here, each mark about 120 bytes. A strip grows with its run's steps. In the build it is the console's own run strip document, made from the run on the page, and nothing is kept.
- The shell workspace is 50 KB of bindings, written once for every place.
- Ontology's page is the circuit maintenance workbench in a frame: its bundle (about 600 KB, read once by each frame) is put together by that design's own server on each request. The check draws the frame and never loads it.
- The parity check draws each of the three observed pages six times (two apps × signed in, palette open, signed out) with the layer's renderer: a few seconds, no browser, no estate run.
- The whole check takes about a minute, most of it the layer drawing every page at each of its choices.

## What the build does in sfx-platform

Every change below is made in sfx-platform, by its own agent, in its own source. Nothing in this repository changes for it.

1. Keep the navigation as one contracted document in sfx-platform, and draw both apps' shells from it: the web's page frame (today the header in `live-circuit/circuit/explorer-shell.js` and the footer in `footer.js`) and the desktop's shell (today `desktop/src/ui/index.html`, `app.mjs` and `shell.css`, and the window title in `desktop/src/main.mjs`). One set of block types or components serves both.
2. Remove the bars and section panels the pages draw of their own (the ontology's brand bar and left nav, the console's own bar), so the shell draws them once. Ontology's eleven sections give way to one page, its review on the circuits, built from the circuit maintenance design. The experience switch (`maintenance.js` `experienceSwitch`, and the experience's top row in `experience.js`) moves into the shell's trail row as Explorer's views, its link named Experience. The run strip (`console/data/pages/run-strip.json`) stays as it is over both views, under the trail row, its Light or dark button replaced by the bar's theme. The experience's Export row moves from its top row to the head of the run.
3. Give the desktop addresses, Back, Forward, Copy link and `sfx://` links, and give the web the rail, palette, status bar and sign-in sheet, as the shells say.
4. Mark each shell fact with the `data-pp-*` attributes this design's blocks draw. Record them from each app's pages with one observation helper under the observed contract, and fail the build when a cell doesn't hold.

The web origin drawn here (`https://staging.sidefx.io/`) is an example on SideFX's own domain. Per the migration plan ([designs/gcp-cluster](../gcp-cluster/README.md)), the browser gateway moves to the GKE Gateway with the sidefx.io certificates. sfx-api names only the API's host (`api-staging.sidefx.io`), so the web app's host name is set when the gateway moves.
