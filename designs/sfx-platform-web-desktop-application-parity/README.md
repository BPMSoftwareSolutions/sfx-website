# One navigation, two apps (design)

A design that never ships. It shows how sfx-platform's web app and desktop app navigate as one, and how a check keeps them from drifting. It also shows where the two designs that carry SideFX to market stand in that one navigation: [circuit maintenance](../circuit-maintenance/README.md) as the **Maintenance** place, and [API catalogue maintenance](../api-catalogue-maintenance/README.md) as the **API catalogue** place.

It is built on the [workspace layer](../workspace-layer/README.md) and holds no code of its own: its screens, block types and words are JSON under draft contracts. sfx-platform builds the shell and both places from this design in its own source. Nothing here reads, imports or runs sfx-platform, and sfx-platform takes nothing from here (AGENTS.md rule 8). sfx-platform's files are named below as text only.

## What today shows

Read from sfx-platform's source at `3c86b5b` on 2026-12-06 and kept in [data/today](data/today). The check holds today's two apps to the one navigation on four pages: Explorer's live circuit, its experience, Maintenance's ontology review and the API catalogue. 14 of 266 cells hold.

- **The web has no shell.** The console's header links to Home, Explorer and Ontology. Projects, Providers, Build, Services and Workspace can't be reached. There's no command palette, no account menu and no theme in the bar. Ontology draws a second brand bar of its own and has no link back to Explorer. The only way out is the browser's Back.
- **The desktop has the better shell, but not all of it.** It has a rail of seven places, a command box (Ctrl K), a status bar, and a sign-in sheet over the shell. But it has no Back or Forward, no addresses and no theme, and its window title never changes. Ontology still draws its own bar inside the desktop's, so there are two brand bars.
- **Neither app keeps the estate or the API's catalogue.** Ontology is eleven sections of its own, none of them on the circuits its findings are repaired on. There is no MCP catalogue, and no page keeps the capability catalogue sfx-api serves.
- **The experience is reached two different ways.** The switch to it sits in the console's own bar, and back on the experience's own top row. Both apps label its link "Live experience", where [the integration plan](../../docs/capability-experience-integration.md#2-the-experience-switch) names it "Experience". The experience's crumbs start at The estate, not at Explorer.
- **The run strip already matches.** Both apps draw one run strip over the console and the experience: Run it, the objective, Replay, Pause, Step, the track of the run's steps, Speed and Live, with the live channel and its lag. The experience keeps the console's run and clock. The strip also has its own Light or dark button, a third theme control beside the experience's top row and none in the bar.
- **The experience can be exported from its own top row.** Its playback, as JSON tied out against the contracts and the run's evidence, or as a PDF.
- **Neither app has an agent.** No Agent in either bar, and nothing beside the page: a person repairs a circuit by hand, where its place lets them. The check's row for the agent's dock is missing in all eight columns.
- **The two apps disagree on most words.** The title, the bar, the account and the status line differ between the apps and between pages.

## The design

- **One navigation, said once.** [data/navigation/navigation.json](data/navigation/navigation.json) is the whole shell: the five bar slots, the eight places with their sections or views, addresses, labels and glyphs, the trail, the status bar, the palette, 13 commands with their keys, the session, the theme and the phone's tabs. Both apps draw their shell from it. Flip a page between Web and Desktop, and only the frame changes.
- **The rail:** Explorer, Maintenance, API catalogue, Projects, Providers, Build, Services, and Workspace at the foot. On a phone the tabs are Explorer, Maintenance, Projects and Workspace, and the rest are under More.
- **The desktop's shell leads; the web's addresses come the other way.** The web takes the desktop's bar, rail, status bar and sign-in sheet. The desktop takes the web's addresses, Back, Forward and Copy link, and `sfx://` links open the same page.
- **Nothing is nested.** A page draws no bar, theme control, section panel or switch of its own. The shell draws the open place's sections beside the rail, and its views in the trail row, so every place is one click from every other in both apps.
- **A place watched or kept more than one way has views, and the shell draws the switch.** Each view is its own page with its own address. The switch stands in the trail row on each of them, with the open one lit:
  - Explorer, "How to watch it": Live circuit (`/circuit/explorer`) and Experience (`/circuit/experience`).
  - Maintenance, "Where to start": In the estate (`/circuit/maintenance`), Ontology review (`/circuit/ontology`) and MCP catalogue (`/circuit/mcp`).

  Each view's popup says what it is and what every view keeps across the switch (the navigation's `keeps`): Explorer's run and its clock, Maintenance's one change set. Explorer's switch is the integration plan's, moved out of the console's own bar because the shell replaces that bar. From the console, Experience opens the open capability's UI/UX contract; with nothing chosen, the experience plays the run.
- **The run strip stays, the same on both of Explorer's views.** It stands under the trail row on Live circuit and on Experience, in both apps, with every control it has today, in the same order. The navigation names its controls, and the check holds the strip as one more fact. The run and its clock carry across the switch. Its Light or dark button becomes the bar's one theme control. Here the strip plays run 321bffd5 from its own timeline, as the [capability experience](../capability-experience/README.md) keeps it. Each mark is a step where it began, and opens that step in the console where this design holds the capability's circuit. The experience keeps its Export row (Export experience playback, Export PDF) at the head of the run. Maintenance has no run strip: its Run it is a trial of the staged changes, played on the drawing.
- **The agent's dock is the shell's, on every place.** Agent stands in the bar (Ctrl J) between Dark or light and the account, and opens the dock: a panel of the shell beside the page, never a page's own, resized by its edge (the shell's `panels`, panel `agent`, the shared splitter's contract) and kept open across places, the same in the web's frame, the desktop's and on a phone, where it slides over the page. It is circuit maintenance's [repair agent](../circuit-maintenance/README.md#adding-the-dock-to-a-design), laid out by its own `js/dock.js` over that design's kept circuits and specs, read by reference, so every repair, proof and count it shows is `repairOf`'s, `proveRepair`'s and `repairPlanOf`'s ([data/surface/dock.json](data/surface/dock.json)). The App controls gain the dock's steps, a walk of it on the capability the shell has open:
  - **Opened:** you open it from the bar, and it lists what the capability's spec and SEJ disagree on, each with what the agent's recipe does, and a drafted line where only a person can give the words.
  - **The agent repairs:** the agent writes every repair it can as SEJ edits, shown in colour, proves each on the capability's fixtures (on the executive financial report, three outcomes selected by the status its last call answers, each clearing its finding, raising none, the fixtures unchanged), and the strip shows the SEJ before and after.
  - **You approve:** the three are approved as one.
  - **Across the estate:** every kept capability's findings by rule, and a card for each pattern the agent has proved, with one sample before and after.
  - **Pattern approved:** you approve the pattern once; every repair of it that holds is applied, a capability a block holds back is left out, and nothing is left open.

  The check holds the dock as one more fact on every observed page, opens it beside all 19 pages of the shell, and fails when a repair approved, on one capability or as a pattern, doesn't hold.
- **A client adds only its frame and its carriers.** [data/shells](data/shells) says, for each app, how it carries the address, session, workspace, theme, tabs, menu, keys, files and layout. It also holds the one account-menu item only that app offers: Get the desktop app on the web, Check for updates on the desktop. The desktop's application menu holds the navigation's commands and the system's roles, nothing else.
- **Drift is a red check.** The shell's block types mark every fact they draw with `data-pp-*` attributes. [scripts/parity.mjs](scripts/parity.mjs) reads those facts back from each page in each app's frame and holds them to what the navigation says. The facts are the title, bar, places, sections, trail, the switch, the run strip, the agent's dock, every command where it lives with its keys, theme, account, status bar and sign-in sheet. Today's apps fail the check. This design's pages pass it in both frames: 266 of 266 cells.
- **Icons are the guides.** Every place, section, view, command and status wears one of the app's glyphs, named on hover and keyboard focus. No two places or sections share a name or a glyph, and the check fails if they do. Maintenance wears `wand`, its views `network`, `finding` and `protocol`; the API catalogue wears `publish`.

## Maintenance and the API catalogue

**Maintenance** is the circuit maintenance design: maintenance from the circuits you already read. It replaces the Ontology place. Ontology's eleven sections are gone. Each is now a view or a lens of the workbench, reached narrow and deep from the review (that design's README lists where each one went). The review keeps today's address, `/circuit/ontology`.

| View | Address | It opens on |
|---|---|---|
| In the estate | `/circuit/maintenance` | Every capability a run reached, each a chip holding its own blueprint, lit as the run left it |
| Ontology review | `/circuit/ontology` | The review's checks by level, each a card holding the circuit it is repaired on |
| MCP catalogue | `/circuit/mcp` | The catalogue's circuits, the registry, the connected servers and their tools, the estate's tooling, and how a model's role chooses |

Under the switch, every view is the same workbench, which has:

- the canvas;
- a circuit's own views (Scenario circuit blueprint, Around it, Its versions);
- the lens beneath, its editors, and the findings on the parts;
- Run it, as a trial;
- the one change set, and Submit;
- the UI/UX contract, composed beside the page it draws.

**Providers** stays the rail's place at `/circuit/providers`, and its page is the circuit maintenance workbench's Providers view, held the same way (`?view=providers&framed=1`). It is the one place providers are kept: created from their source or imported as a provider contract, given an entry in each language they run in, verified, and kept up. It keeps everything today's provider workspace does: importing a provider contract, and a draft kept while signed out, which is the change set the build keeps in the browser until Submit. Its changes go to the one change set Maintenance keeps.

**The API catalogue** is the API catalogue maintenance design: one place, one page at `/circuit/api-catalogue`. Its canvas holds the catalogue's circuits, every generation with the pointer, the 28 commands and the host. Its lens holds the tiles, the editors and the change set, with Publish, Activate it and Roll back. Its circuit is a level below the catalogue, the page's own.

**How this design holds them.** Each page is its design's own page, held in the shell's frame ([data/surface/surface.json](data/surface/surface.json) `held`). Each is served by its own server beside this one ([data/layer.json](data/layer.json) `beside`) and opened with `framed=1`. Framed, a page draws no brand and no theme control, and it takes the shell's theme as it changes. The workbench also leaves out its own switch between the three views, because the shell's trail row holds it. Nothing of either design is copied here. The check draws the frame and never loads it. A rule of the check holds that every held page is a page of the shell, served by a design beside this one.

## Run it

```
node designs/sfx-platform-web-desktop-application-parity/scripts/check.mjs            every check, in about 20 seconds, no browser, no estate, nothing of sfx-platform read
node --watch designs/sfx-platform-web-desktop-application-parity/scripts/serve.mjs    http://127.0.0.1:4188/designs/sfx-platform-web-desktop-application-parity/  (fixture data, no sign-in)
node designs/sfx-platform-web-desktop-application-parity/scripts/parity.mjs [--check] lay the pages, the identity map, the menu, the strips, the agent's dock and the matrix out again from the data
node designs/sfx-platform-web-desktop-application-parity/scripts/look.mjs <out-dir> [--client web]   a look at the agent's dock: Agent pressed with the mouse, then each of its steps, as screenshots
```

The server starts the circuit maintenance and API catalogue maintenance designs' own servers beside it. Circuit maintenance reads its kept run with your `sfx login` session when it starts, as its README says.

## The screens

| Screen | What it draws |
|---|---|
| [The shell](http://127.0.0.1:4188/designs/sfx-platform-web-desktop-application-parity/workspaces/shell) | The one shell on any page, for example `page=explorer`, `page=explorer-experience`, `page=maintenance`, `page=maintenance-review`, `page=maintenance-mcp`, `page=api-catalogue` or `page=projects-tasks`. The run strip stands over both of Explorer's views. The shell is drawn in the web's browser frame, the desktop's window with its application menu, both side by side, or a phone with the places as tabs and the sections as chips. Over it can stand the command palette, the account menu, the keyboard shortcuts, or the sign-in sheet when signed out. |
| [The parity check](http://127.0.0.1:4188/designs/sfx-platform-web-desktop-application-parity/workspaces/parity) | How many cells hold, drift or are missing, then every navigation fact as a row, with each app's four observed pages as columns. It shows today or as designed. Hovering a cell shows what the navigation says, what the page shows, and where in sfx-platform it was found. |

## The documents and their contracts

| Document | Contract | Written by |
|---|---|---|
| [data/navigation/navigation.json](data/navigation/navigation.json) | [navigation.draft.schema.json](contracts/navigation.draft.schema.json) | By hand: the product's one navigation |
| [data/shells/web.json](data/shells/web.json), [desktop.json](data/shells/desktop.json) | [shell.draft.schema.json](contracts/shell.draft.schema.json) | By hand: each app's frame and carriers |
| [data/today/web.json](data/today/web.json), [desktop.json](data/today/desktop.json) | [observed.draft.schema.json](contracts/observed.draft.schema.json) | Read from sfx-platform's source as text, each fact with the file it was found in. A fact of a place today's apps don't have (Maintenance by its name, the API catalogue) is recorded from what those reads found: the places the header and the rail name |
| [data/surface/surface.json](data/surface/surface.json) | [surface.draft.schema.json](contracts/surface.draft.schema.json) | By hand: the design's own words, the pages the check observes, and the pages another design draws (`held`) |
| data/surface/pages.json, select.json, menus.json, strip.json, dock.json | [surface.draft.schema.json](contracts/surface.draft.schema.json) | scripts/parity.mjs, from the navigation, the shells and the run's timeline |
| [data/drift/drift.json](data/drift/drift.json) | [drift.draft.schema.json](contracts/drift.draft.schema.json) | scripts/parity.mjs, from the navigation, today's records and this design's pages |

The observed contract is the one the build uses too. sfx-platform's observation helper records the same facts from each app's real pages under it, and holds them to the navigation.

## What it costs

- **The navigation** is 16 KB, each shell 2 to 4 KB, and the laid-out pages 19 KB. Nothing grows with the estate: a place or a view is about 300 to 600 bytes in the navigation and 600 in the pages.
- **The run strips** are 31 KB, one for each capability the console or the experience can open here, each mark about 120 bytes. A strip grows with its run's steps. In the build it is the console's own run strip document, made from the run on the page, and nothing is kept.
- **The agent's dock** is 56 KB laid out: the two capabilities the shell opens, at three steps each, and the estate at two. In the build nothing is kept: the dock is drawn from the open capability's SEJ and spec as the page holds them, and across the estate from the catalogue's read of the declarations, once per estate.
- **The shell workspace** is 50 KB of bindings, written once for every place.
- **The held pages:**
  - Maintenance's frame reads the circuit maintenance bundle, about 910 KB, once for each frame. That design's server puts it together on each request. Its review view takes about 12 seconds to draw in the design, because it draws every check's circuit small.
  - The API catalogue's frame reads that design's bundle, about 330 KB.
  - The check draws each frame and loads neither.
- **The parity check** draws each of the four observed pages six times: two apps, each signed in, with the palette open, and signed out. It uses the layer's renderer: a few seconds, no browser, no estate run.
- **The whole check** takes about 20 seconds, most of it the layer drawing every page at each of its choices.

## What the build does in sfx-platform

This is the guide sfx-platform's agent follows. Every change below is made in sfx-platform, by its own agent, in its own source. Nothing in this repository changes for it.

Nothing in sfx-platform reads, imports, links or pins this repository. Read this design, [circuit maintenance](../circuit-maintenance/README.md) and [API catalogue maintenance](../api-catalogue-maintenance/README.md) as the specification, and write what they say into sfx-platform's own source. Take their JSON and stylesheets as text, and their scripts' logic as it stands. From then on those files are sfx-platform's. The adoption commit's message names the sfx-website commit they were written from; no file does.

Each choice below is made, with its reason. Where this guide says nothing, the design is the answer: do what it does.

### The shell

1. **One navigation, both shells.** Keep the navigation as one contracted document in sfx-platform, and draw both apps' shells from it, with one set of block types or components for both. Today the web's frame is the header in `live-circuit/circuit/explorer-shell.js` and the footer in `footer.js`. The desktop's is `desktop/src/ui/index.html`, `app.mjs` and `shell.css`, with the window title in `desktop/src/main.mjs`. The Ontology place becomes Maintenance, and the API catalogue joins the rail after it.
2. **Remove what the pages draw of their own.** That is the ontology's brand bar and left nav, and the console's own bar, so the shell draws them once.
   - Ontology's eleven sections give way to Maintenance's three views.
   - The experience switch (`maintenance.js` `experienceSwitch`, and the experience's top row in `experience.js`) moves into the shell's trail row as Explorer's views. Its link is named Experience.
   - The run strip (`console/data/pages/run-strip.json`) stays as it is over both of Explorer's views, under the trail row. Its Light or dark button is replaced by the bar's theme.
   - The experience's Export row moves from its top row to the head of the run.
3. **Addresses and the shell, both ways.** Give the desktop addresses, Back, Forward, Copy link and `sfx://` links. Give the web the rail, palette, status bar and sign-in sheet, as the shells say.
4. **The check, in the build.** Mark each shell fact with the `data-pp-*` attributes this design's blocks draw. Record the facts from each app's four observed pages with one observation helper, under the observed contract, and fail the build when a cell doesn't hold.

### Maintenance and the API catalogue

5. **Each is its own page in both apps, under the shell.**
   - Maintenance is one page that answers three addresses: `/circuit/maintenance`, `/circuit/ontology` and `/circuit/mcp`. It switches between them without reloading.
   - The API catalogue is one page at `/circuit/api-catalogue`.
   - Each is served the way the experience page is ([its integration plan, decision 1](../../docs/capability-experience-integration.md#1-its-own-page-in-both-clients)). Its page and modules go in the web's served files and the desktop's server. `ontology` is served today; `maintenance`, `mcp` and `api-catalogue` are reserved beside `experience`.
   - Every level the page's crumbs show is in the address query, under the name the design's state gives it: `open` (a capability, or a command), `sel` (a part), `check` (a review check), and `view` (Around it, Its versions). So Back, Forward, Copy link and an `sfx://` link land on that level.
   - Both pages need a session. Signed out, the sign-in sheet stands over the shell, and the page opens again after sign-in.

   **Reason:** a place's view is its own address, as Explorer's are, so the shell's switch is a plain link and the trail is the address.
6. **Nothing of the shell is drawn twice.**
   - The workbench's top row stays as the page's own toolbar, under the trail row. It keeps its crumbs, which continue the trail from the view, and its actions: New, Capabilities, Clean up, Change set and Run it on Maintenance; New capability, Changes and Publish on the API catalogue.
   - It draws no brand, no theme control, and no switch between In the estate, Ontology review and MCP catalogue. The bar's theme and the trail row's switch are the shell's.
   - A circuit's own views (Scenario circuit blueprint, Around it, Its versions; The catalogue, Its circuit) stay on the page, with its camera controls.
   - Expand lays the canvas over the page's view, under the bar and beside the rail, never over them.

   **Reason:** that is how this design draws both pages (`framed=1`), and "Nothing is nested".
7. **The change set is the place's.**
   - Maintenance's one change set holds every edit staged on any of its three views. It is kept in the tab's session storage under `sfx.maintenance.changes`, so the switch, Back, Forward and a reload all keep it. Submit clears it.
   - The API catalogue's staged changes are kept the same way, under `sfx.api-catalogue.changes`, and Publish clears them.

   **Reason:** the navigation says each view keeps it (`keeps`), and an edit is never lost by moving between the ways in.
8. **One engine, the circuit maintenance design's, draws both places.**
   - Its pure modules become sfx-platform's own modules: `js/model.js`, `layout.js`, `draw.js`, `lights.js`, `lens.js`, `estate.js`, `ontology.js`, `mcp.js`, `experience.js`, `panels.js` and `app.js`. They are environment-neutral, so the pages and the tests run the same code.
   - The API catalogue's modules (`model.js`, `canvas.js`, `lens.js`, `app.js`, `sha256.js`) import them, as that design does. One drawing and one circuit contract serve every circuit both places keep.
   - The browser's part (each design's `prototype.js`, with circuit maintenance's `camera.js` and `morph.js`) becomes each page's controller.
   - The console keeps its own engine, looks and words, and neither is retrofitted to the other ([the integration plan](../../docs/capability-experience-integration.md#what-you-must-not-do) holds the same for the experience).

   **Reason:** a second implementation written beside the design's engine would drift from it.
9. **The look is the designs', value for value.**
   - `designs/circuit-maintenance/styles/circuit.css` and `designs/api-catalogue-maintenance/styles/catalogue.css`, with their tokens in Dark and Light.
   - The app's glyph sprite, and the emblems by reference.
   - Every word from the designs' `data/surface.json`, and every size, pace and timing from their `data/look.json`. No word or number in code.
10. **What a page reads.** Opening a view, switching or reloading reads and admits nothing (AGENTS.md rule 2). Every read goes through an operation the API already has:
    - **Circuits:** `GET /sfx/v1/circuits` and `GET /sfx/v1/circuits/{id}/details`, through the console's capability documents.
    - **The run In the estate stands on:** `run=<id>` in the address, else the newest retained run, read as the console reads runs. When the caller has no retained run, that is the page's empty state, never an error: the run strip says "No run yet" with Start a run and the objective (`data/surface/surface.json` `strip.words`), and the canvas says the `empty` state (`data/navigation/navigation.json` `states.empty`). "Could not read" is only for a read the workspace refused (`states.refused`).
    - **The ontology review:** the design's checks (`data/checks.json`), run over the catalogue and the declarations the review samples.
    - **The MCP catalogue:** the output of `read-mcp-catalog`, which reads the estate's MCP tooling. No declared capability reads the registry's stages or the servers' tools yet. Until one does, the page draws those parts as not read yet. The build never reads the database.
    - **The API catalogue:** the output of publish-host-capabilities' newest read run (`GET /sfx/v1/runs/{runId}/output`).
11. **What a page admits.** Each of these is one run, admitted through `POST /sfx/v1/runs` on the person's word:
    - Run it: a trial with the staged changes.
    - Submit: one authoring run for the declarations. Each UI/UX contract goes to the API's catalogue by its digest.
    - A call through `call-mcp-tool`.
    - Publish, Activate it and Roll back: each a publish-host-capabilities run, as the operator. Read again re-reads the pointer, the index and the receipts as synchronous queries and admits no run; it replaces today's Read again run.

    No sfx-api operation is added.
12. **What sfx-platform does not build.** Some parts the designs name as "the build's" belong to the estate or to sfx-api:
    - a role's tool choice, in its model-selection data;
    - the API's catalogue keeping UI/UX contracts by digest;
    - the output's figures as each source returns.

    Until they exist, the page draws their absence as it is, never a stand-in.
13. **The scenes are tests, not features.** The tests replay the designs' scenes against the page's one `step`, as each design's check does:
    - troubleshoot, compose, ontology and mcp;
    - catalogue and retire.

    Neither app serves the scenes, their player, their narration or the review pages. The tests are driven by the contracts and the scenes. None restates a schema rule.

### The agent's dock

14. **The dock is the shell's panel, beside every place's page, in both apps.** Agent in the bar opens and closes it (Ctrl J), and the dock stays open as the person moves between places. It is resized by its edge and kept in the layout, as every panel is. It is circuit maintenance's dock module (`js/dock.js`) with its repairs (`js/repair.js`), its recipes (`data/repairs.json`) and its words (`agent.repair`), taken into sfx-platform's own source with the engine in 8. Each repair is applied through the open page's own editor, so it lands in that place's change set (7) and goes to the catalogue with Submit. Nothing is admitted by opening the dock or proving a repair: a proof runs the capability's fixtures in the page.

    **Reason:** "On any screen, the user should have access to an agent that can assist in the authoring and repair of a circuit."

### Order, and done

1. The shell, in both apps, from the navigation (1 to 4), with the check red until it holds.
2. Maintenance:
   - In the estate first.
   - Then Ontology review, which replaces the eleven sections and keeps `/circuit/ontology`.
   - Then MCP catalogue.
3. The API catalogue.

The work is done when:

- the build's check holds every cell on both apps' real pages;
- every scene of both designs replays against the pages;
- the owner has used Maintenance and the API catalogue in both apps.

The web origin drawn here (`https://staging.sidefx.io/`) is an example on SideFX's own domain. Per the migration plan ([designs/gcp-cluster](../gcp-cluster/README.md)), the browser gateway moves to the GKE Gateway with the sidefx.io certificates. sfx-api names only the API's host (`api-staging.sidefx.io`), so the web app's host name is set when the gateway moves.
