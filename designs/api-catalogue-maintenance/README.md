# API catalogue maintenance (design)

**2026-12-07 · a design, live in Workbench › Designs as it was published.** These screens keep sfx-api's capability catalogue from sfx-platform. They show what the API serves, every generation of the catalogue and the pointer that names the active one, and each capability down to its own scenario circuit. They also show the publisher's lifecycle, exactly as sfx-api declares it:

- A change is staged, then published as a candidate that grants nothing.
- A candidate is activated only once every capability compiles and every fixture ends as it expects.
- An earlier catalogue is restored by rolling back to its digest.

Below the catalogue sits every other engineering change the platform takes, so nothing has to be changed outside these screens: the estate's SQL and the identity database's, Google Cloud (where sfx-api runs, its scale and its OpenTofu), the credentials, the declarations (in the circuit maintenance workbench, framed here) and sfx-api's releases. Each change has its lifecycle on the screen, and each step names the capability it calls and whether the backend has it.

Thirty-five scenes play the flow on the screens themselves, step by step. Eleven of them publish any number of capabilities, one at a time or several together ([Publishing](#publishing-any-number-of-capabilities)). Four of them make everything the coding agent needs, so all thirteen of its use cases can run ([A consumer's needs](#a-consumers-needs-the-coding-agents-thirteen-use-cases)).

The owner, 2026-12-09, on Google Cloud: “We will need a GCP tab so that we can manage our GCP cloud infrastructure … We will build up the capability catalogue with the capabilities that can build this out and help automate it directly from our platform. Hence, GCP integration will be narrow and deep architecture within the API catalogue maintenance.”

The owner, 2026-12-08, on whether these screens change and create stored procedures: “We need to have all engineering change capability built into that maintenance screen, right? Because we don't want to have to go outside of the maintenance screen to make any type of changes.”

The owner, 2026-12-07: “we also need to design the API capability catalogue maintenance screens as well so that we'll have the ability to manage the catalogue directly from the sfx-platform” (with sfx-api's `docs/stable-evolvable-execution-surface.md` and `docs/all-governed-change.md`). And: “api-capability-catalogue maintenance will have it's own design screens as well, apart from circuit maintenance”.

## Run it

```
node designs/api-catalogue-maintenance/scripts/check.mjs [--api <sfx-api folder>]    every check, in about six minutes, no browser, no network
node designs/api-catalogue-maintenance/scripts/serve.mjs                              http://127.0.0.1:4193/designs/api-catalogue-maintenance/   (Ctrl+C stops it)
node designs/api-catalogue-maintenance/scripts/read.mjs [--api <sfx-api folder>] [--check]   read the catalogue and its circuits again from the sfx-api repository (read only)
node designs/api-catalogue-maintenance/scripts/engineering-read.mjs [--api <sfx-api folder>] [--check]   read the engineering areas again: the databases' objects and the record (SELECT only, as your Azure CLI sign-in), the credential references and the releases
node designs/api-catalogue-maintenance/scripts/platform-read.mjs [--api <sfx-api folder>] [--check]   read the platform sfx-api runs on again, from sfx-api's own files (read only, nothing is called)
node scripts/proof/cli-session.mjs | node designs/api-catalogue-maintenance/scripts/runs-read.mjs   read the publisher's runs and receipts again from the staging API (published GETs only)
node designs/api-catalogue-maintenance/scripts/active-read.mjs [--check]          read the active catalogue's pointer, generations and index again from its store, as your gcloud sign-in (read only)
node designs/api-catalogue-maintenance/scripts/staged-read.mjs <forms.json> [--check]   write the staged drafts from a copy of the Foundry's change forms
node designs/api-catalogue-maintenance/scripts/walk.mjs <scene> [--ties]          walk a publishing scene with no browser: each beat's state, its runs' receipts and costs, and its plan's ties
node designs/api-catalogue-maintenance/scripts/readiness-prove.mjs [--scene <s>] [--drafted] [--publish] [--hold]   run every scene's acceptance on the isolated composition, each tie expected beside observed
node designs/api-catalogue-maintenance/scripts/look.mjs <out-dir> [--only review,screens,gcp,host,sql,estimate,beats-<scene>,play-<scene>] [--theme dark|light|both]
```

The pages:

- **Review** (`/designs/api-catalogue-maintenance/`) has four parts:
  - the scenes;
  - the screens they pass through, each the catalogue itself in that state and never a picture;
  - what you maintain, and which step of which scene does it;
  - which parts are sfx-api's and which are the design's.
- **The screens** (`prototype.html`) are yours to use:
  - Click any chip, tile or part. Hover any of them to see what it says in full.
  - Escape goes up a level.
  - Wheel or drag moves the camera.
  - `?open=<command>` opens on a capability's circuit, and `?sel=<part>` opens with a part selected.
  - `?view=sql` opens on SQL (`&db=identity` on the identity database). From anywhere, it's the **SQL** button in the top bar.
  - `?view=gcp` opens on Google Cloud. From anywhere, it's **Google Cloud** in the top bar.
  - `?view=ready` opens on Readiness. From anywhere, it's **Readiness** in the view bar.
- **A scene** (`prototype.html?scene=catalogue`, `?scene=retire`, `?scene=sql`, `?scene=ssms`, `?scene=engineering`, `?scene=scale`, `?scene=agent-conversations` and the others the review lists) has the player at the bottom:
  - Space plays or pauses, ← and → step, R restarts and C turns captions off.
  - **Your turn** cues each part and waits for your click.
  - `&at=<step>` opens a scene at that step, and `&play=0` opens it paused.

Every address is the design's fixture data, and serving calls no sfx-api operation and admits no run. Two reads use your own sign-ins on this machine, both read only:

- Opening an object in SQL whose source the design doesn't keep reads it with one SELECT through the capability console's read-only window (`designs/capability-maintenance/scripts/estate.mjs`), as your Azure CLI sign-in, held in memory for the server's life. The scenes open only sources the design keeps.
- The declarations area frames the circuit maintenance workbench, whose server starts beside this one and reads its kept run with the SideFX CLI session, as that design's README says. If it can't start, the server says why when it starts, and the frame answers not found.

## The screens, narrow and deep

The catalogue opens on its canvas, with four rows:

1. **Its circuits.** The three capabilities that change the catalogue each stand as a chip holding its own scenario circuit blueprint:
   - publish-host-capabilities, which publishes, activates, rolls back and reads;
   - verify-capability-evolution;
   - run-host-catalog-fixture.

   Clicking a chip opens its circuit.
2. **Generations.** Every generation the record names, in the order it was published:
   - the pin over the active one is `active.json`;
   - an arc runs back from each rollback to where it returned;
   - a withdrawn generation is red, and its lens says why (the incident `nested-declared-change-commits`, rolled back by run `bb3da385`).
3. **Capabilities.** Each of the 28 capabilities stands under its domain (content, estate, ontology). Its chip shows its method and path, who may call it, its fixtures, the worst finding on it, and its own blueprint.
4. **The host.** sfx-api's revision, the catalogue store and its pointer, the 36 capabilities the image keeps, the governed lane, the installed providers and the evolution proof (6 of 6 held).

Beneath the canvas sits the **lens** for whatever is open: a few big tiles with icons, each with a popup carrying its full value, and the actions under them. An action opens its editor in place:

- **A fixture**: an input and the outcome it ends at. None of the 28 capabilities has one today, so activation proves only that they compile.
- **Route and callers**: the method and path, and who may call it.
- **A new capability**, from one of two shapes:
  - **answering from an estate capability**, the shape the ontology capabilities have, with estate capabilities suggested as you type;
  - **authoring a declaration in the catalogue**, the shape the catalogue's authoring capabilities have (author-capability, author-provider). It compiles and composes the declaration whole, mints its digests and checks its completeness with the host's own operations, then has the estate store it through its one persistence contract, `store-declaration`, against its expected digest. Nothing in it calls an estate writer. `store-declaration` is not declared yet, so a capability that calls it is found as what the backend must add, not refused: it is published and tried as if it were there, and the need beside it says what it calls for.
- **Retire it**: publish and activate a catalogue that does not name the capability.

The route and new-capability editors show, as you type, the refusal the activation would meet: a route the image keeps, a provider it does not install, a capability the estate does not declare, or authoring through the estate's own writers.

**The catalogue authors, and the estate only stores.** The owner decided this on 2026-12-07 ([the decision](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)). A capability that calls `apply-declared-change` or an estate writer has the estate alter itself, so it is refused (`authors-through-estate-writers`), whether or not the governed lane names it. `submit-ontology-change-set` carries that finding today, which is true: its one write is a dispatch to `model-declare-provider-role`. A trial of an authored declaration is the publisher's own mechanism, a candidate whose fixtures run while the pointer stays. author-capability's first fixture re-authors an installed capability and expects it unchanged by its digest. A UI/UX contract is published here by its digest as an entry of its own; the store refuses any entry that isn't a host capability today, and the build adds the entry kind.

**Open its circuit** draws the capability's circuit with the circuit maintenance design's own engine. **Try it** runs it by the circuit's rules. The dot travels the drawing's own wires, out to the capability it calls and back, and each part stays lit.

**The change set** holds every staged edit with what it was before. It names each refusal and the capability it is on, and Publish waits while one stands. Publishing makes generation N+1, named by the SHA-256 of what it holds; the pointer does not move. **Activate it** verifies the candidate whole:

- every capability compiles;
- every fixture runs to its expected outcome;
- the pointer still names what the candidate follows.

Only then does the pointer move. Otherwise it is refused with the publisher's own code. **Roll back** activates an earlier generation by its digest.

## SQL, the way SSMS works it

The owner, 2026-12-08, on the first version of these screens, where a procedure's source was five clicks deep (the catalogue, Engineering, Estate SQL, the object's dot among 936, its lens, then Change its source): “When I go to SSMS, everything is simple. Why do I have to make a lot of clicks just to get to a editor for SQL?” And: “Get all these clicks out of the experience. I need full control for SQL, just like SSMS.” And, 2026-12-09, on the second version, which had the editor but not the workspace around it: “The SSMS-like SQL editor needs to function just like SSMS editor. The user should have complete flexibility of the editor display, panels, sidebars, slider controls, row selection, panel resizing, panel hiding, "Execute" button turn square when clicked (or F5 hit), cancel query, export data, clipboard copy, etc. The design falls short of all these important UX/UI features, when we need maximum engineering capabilities in the SQL management tool.”

So SQL is not an area one level below the catalogue. It is its own view, one click from anywhere (the **SQL** button in the top bar, the SQL tab of the view bar, either SQL chip on the catalogue's Engineering row, or `?view=sql`), and it is SSMS's workspace, every part of it under a person's control. Every command is data (`kinds.json` `sql.commands`: its glyph, its keys, the command it sends, where it applies, whether it is a setting that is on), and the menus, the toolbar, the right-click menus and the grid's own buttons are lists of those commands (`sql.menus`, `sql.toolbar`, `sql.context`, `sql.gridBar`, `sql.explorerBar`). Every word is `surface.json` `sql`; every size is `look.json` `sql`.

- **The menu bar and the toolbar**, as SSMS has them: File, Edit, View, Query, Results, Window and Help, each item with its glyph, its words and its key, ticked when it is a setting that is on and greyed when it can't be used now; Window lists the open tabs. The toolbar holds New Query, Open and Save, the database, **Execute** and Parse, comment and indent, Results to Grid, Text or File, Find, and the windows' toggles.
- **Execute turns into a red square** the moment a query starts (F5, Ctrl+E, Alt+X or the button). The tab spins and says it's executing, and the status bar is striped and keeps time while it runs. Pressing the square, or Alt+Break, **cancels** it: the batch it is in is rolled back, the batches before it stay committed, and Messages says so. Each batch takes its own time (`look.json` `sql.batchMs`, and a `WAITFOR DELAY`'s delay), on the page's clock.
- **Object Explorer** on the left: each database (the estate's `sidefx` and `sfx-identity-database`), its folders by kind as SSMS names them (Tables, Views, Stored Procedures, Table-valued Functions, Scalar-valued Functions, Triggers) with their counts, and every object under them. A folder small enough to read at a glance opens on its own. Typing in the filter narrows the whole tree; Enter opens the first match. An object changed outside the record carries a warning, and one changed here a check. Refresh and Collapse All sit in its header. The **+** on a folder starts a new object of its kind from its shape (`kinds.json` `areas.newSql`). **Right-click an object** for SSMS's menu: Modify, Select Top 1000 Rows, Execute Stored Procedure…, Script as CREATE, ALTER, CREATE OR ALTER, DROP, or DROP and CREATE (each opens a new query), Copy Name, Copy Script, Record What's Installed (for one changed outside the record) and Properties. Drag an object into the editor and its name is written there.
- **Every window can be moved, resized and hidden.** Object Explorer, Properties and the results pane each have a splitter: drag it, move it with the arrow keys, or double-click it back to where it started. Each one hides to a dock at its edge that brings it back (F8, F4, Ctrl+R). The results pane maximizes over the editor. **Full screen** (Shift+Alt+Enter) leaves only the workspace, and Esc brings the rest back. **View › Reset Window Layout** puts everything back. The layout a person leaves, the zooms included, is kept in the browser.
- **The document well**: tabs side by side, each with its glyph, a dot when it has changed, and its ×. Drag a tab to reorder; a middle click closes it. Right-click a tab to save it, close it, close all the others, or copy its title. Closing a tab that has changed asks whether to save it; closing one that is running asks whether to stop it. Close All keeps the ones that have changed and the ones running.
- **The editor** holds the source itself, with line numbers, T-SQL lit (`kinds.json` `sql.keywords`) and the caret's line marked. Its zoom is the status bar's slider, Ctrl+wheel or Ctrl+Shift+. and Ctrl+Shift+,; word wrap, line numbers and the line of guides switch on and off from View. Tab and Shift+Tab indent and outdent the lines selected; Ctrl+K Ctrl+C and Ctrl+K Ctrl+U comment and uncomment them; Ctrl+Shift+U and Ctrl+Shift+L change their case. Each edit goes through the text box's own undo, so Ctrl+Z takes it back. Find and Replace (Ctrl+F, Ctrl+H) has match case, whole word and regular expressions, and counts the matches as it marks them; F3 and Shift+F3 move through them. Go To Line is Ctrl+G. **IntelliSense** lists schemas, objects and keywords as a word is typed, or on Ctrl+Space, and a schema's objects after its dot. F12 opens the object whose name is at the caret. Right-click the editor for Execute, Parse, cut, copy and paste, comment, definition, IntelliSense, find and go to.
- **F5 runs the tab, or only what is selected**, batch by batch between `GO` lines. **Parse** (Ctrl+F5) checks each batch without running it, as SSMS does. Any statement runs: `CREATE`, `ALTER` or `CREATE OR ALTER` of a procedure, function, view or trigger; `CREATE TABLE`, `ALTER TABLE … ADD`, `DROP`; a grant; several statements in one batch; anything else. There is nothing to stage and no preflight to press. Each object a batch changes is installed, read back by its digest and kept in the record. SQL Server's own errors answer what it would refuse: an unclosed quote or comment, a missing `END`, an object that already exists or doesn't. Each error names its line, and clicking it takes the caret there.
- **Under the editor**, as in SSMS: **Results**, **Messages** and **History**. Results is a grid by default (Ctrl+D): a SELECT of `sys.objects`, `sys.procedures`, `sys.views`, `sys.tables`, `sys.triggers` or `INFORMATION_SCHEMA.ROUTINES` answers from what the design holds, with `TOP` and a name `LIKE`. **Select** cells by click and drag, whole rows by their numbers, whole columns by their headers, and everything with the corner or Ctrl+A. Shift extends a selection, Ctrl adds a range, and the arrow keys, Page Up/Down and Home/End move it. Drag a column's edge to resize it, or double-click it to fit. Ctrl+wheel or the status bar's second slider zooms the grid. **Copy** (Ctrl+C) puts the selection on the clipboard as tab-separated text, ready for Excel; Copy with Headers (Ctrl+Shift+C) adds the column names; it also copies as CSV or as JSON. **Save Results As** downloads the grid as CSV, text or JSON. Results to Text prints the grids as fixed-width text, and Results to File (Ctrl+Shift+F) saves them as a report. Messages says what each batch did, with its digest and run; right-click it to copy one message or all of them. History lists the record's changes of the open object, newest first, each with its digests before and after. One made here opens as it was, and F5 puts it back.
- **Properties** (F4) is the window SSMS has on the right: the object open or picked (its name, schema, kind, database, when it was changed, its size, its digest and what the record last made it, what it uses, what uses it and the steps that run it), then the query's connection, how its last run went (state, elapsed time, rows, batches) and the editor (title, lines, characters, file).
- **The status bar**, as SSMS's: what the query did (connected, executing, executed successfully, completed with errors, cancelled), coloured by it; the database; who runs it and through which capability; the elapsed time as hh:mm:ss; the rows; the caret's line, column and character; then the editor's zoom and the grid's zoom as sliders.
- **A line of guides** over the editor says what the object is: its kind and size, its digest, what it uses and what uses it, the capability steps that run it (a link to that circuit in the workbench), when the record last changed it, and, for one changed outside the record, its installed and recorded digests with **Record what's installed** beside them.
- **Help › Keyboard Shortcuts** (F1) lists every key, menu by menu, chords included. A key the text box owns (undo, redo, cut, copy, paste, select all) is left to it.

What the backend can't run yet is drawn on its message as a need, never refused. `execute-estate-sql` runs it all. Today's `apply-estate-sql-change` takes one object's whole source and refuses a grant, a login or a user, a server change, a second batch, or more than one statement; each of those runs here with that need on its message. Two more needs come from this workspace. Cancelling a running batch needs `cancel-estate-sql` (need `sql-cancel`), the capability that stops a run `execute-estate-sql` admitted and rolls back the batch it is in. Parse needs `execute-estate-sql` to compile without running (need `sql-parse`). Execution plans are not drawn yet.

Two scenes play it. `?scene=sql`: a procedure opened from the filter and changed with F5, put back from its history, a new procedure with a grant after `GO`, and a function changed outside the record, recorded as installed. `?scene=ssms`: a query that waits is executed (the red square) and cancelled; a query of 281 procedures has its rows selected with Shift, copied with headers, saved as CSV and printed as text; Object Explorer and the results are hidden to docks, Properties shown, full screen entered and left, and the layout reset; the keyboard shortcuts are opened; and a procedure is scripted as Execute from its right-click menu.

## Engineering, below the catalogue

The catalogue's canvas has a fifth row, **Engineering**: one chip for each area, with its counts and what is staged in it. Its two SQL chips open SQL on their database. Every other area opens on its own canvas, its lens beneath, and every change made there goes through the same steps: written whole, a plan or check that keeps nothing, staged in Changes with its gate, then applied and read back by its digest. Changes holds engineering changes beside the catalogue's, and each is applied on its own, never published with a catalogue.

- **Google Cloud**: where sfx-api runs, and its scale, in the section below. **OpenTofu** opens one level under it: the files in `infra/gcp-integration`, read where the repository keeps them, each with the blocks it declares. A file is edited whole, planned (every resource it would create, change or destroy, with the settings that change), then applied from that plan only.
- **Credentials**: the 9 references the records and circuits name. A new value goes into a field that never shows it; storing answers the next version. No value is read, shown or kept anywhere.
- **Declarations**: the circuit maintenance workbench, framed on this page, where every one of the 862 capabilities is maintained on its scenario circuit. The catalogue authors each declaration whole and the estate stores it as given.
- **Releases**: the revision the cluster serves and the commits since its image was built. Releasing a commit builds the image, proves its kernels and serves it as the next revision; the revision before can be served again.

Each step of a change names the capability it calls, with one of three marks: **served today**, **approved, not built**, or **the backend must add**. A step the backend can't take yet is drawn and played as if it could, with the need beside it. The design records these needs for the backend:

- `execute-estate-sql` (to be added): runs T-SQL as the operator the way SSMS runs it, each batch between `GO` lines in its own transaction, any statement; reads back every object a batch changes by its digest, answers rows and messages, and keeps every change in the record. Until it is built, `apply-estate-sql-change` (approved 2026-12-06, not built) only revises an object that exists: it must also create one, retire one, change a table's columns, and take the database it changes so the identity database's objects change the same way.
- To be added to the catalogue: `read-estate-sql-inventory`, `read-estate-sql-object`, `read-engineering-change-record`, `read-retained-sql-source`, `record-estate-sql-object`, `plan-infrastructure`, `apply-infrastructure-plan`, `read-infrastructure-state`, `list-credential-references`, `author-capability`, `store-declaration`, `build-api-image` and `roll-out-api-revision`; and for Google Cloud, `read-gcp-platform`, `plan-gke-workload`, `apply-gke-workload-plan`, `estimate-gcp-cost`, `read-gcp-sku-prices`, `read-gcp-cost`, `run-declared-load-test` and `read-service-levels` (below).
- Served today: `store-credential` and `accept-hosted-execution-profile` (sfx-api's host), and `read-credential-non-disclosure` and `summarize-release-checks` (the estate).

What each capability does is in `data/kinds.json` (`areas.capabilities`), and a step's popup says it in full.

## Google Cloud, narrow and deep

**Google Cloud** is a tab of its own in the top bar, and a chip in Engineering. It opens on the platform sfx-api runs on, drawn from sfx-api's strategy for scale (`docs/scale/README.md` at the commit `data/platform.json` names), in four rows:

1. **The platform.** Each tier in its column, wired to the tiers it calls: the clients, the gateway, the request tier, shared state, Cloud Storage, the vault, the workers, the singleton roles, Cloud SQL and the cluster. Every Pod stands, one for every Pod the tier runs: a box with a tick for each kernel while there are few, a dot each when there are many (up to 800 in the load test), each with its own popup. A tier's chip carries its Pods, what it costs a month and its findings.
2. **The nine classes of service** (A, L1, L2, L3, R, S, P, C, E), each with its objective and what staging measures now, met or missed.
3. **The seven stages** of the roadmap to 10K users, each with what it must come after, and its exit as a condition the screen tests: met, waiting on code delivered in another repository, next, or to do.
4. **The capabilities** that look after it, each marked as the catalogue has it, and the **OpenTofu** files, which open one level deeper.

Clicking a tier opens its lens: its settings as sfx-api's files hold them, its Pods, its cost and every finding on it. **Change it** opens the tier's editor: each setting a choice, the plan beside it (every Kubernetes object or resource it would create, change or destroy), the cost before and after, and the findings the change would stand on. A finding's chip repairs it in one click. A change is planned (a dry run kept by its digest), staged in Changes beside every other, and applied from that plan only: a plan of another change, or a change that would stand on a danger, is refused at apply, with why. **Run the load test** plays the strategy's three loads (today's busiest hour, ten times it, 10K users at peak) at today's cost of a request or stage 2's proposed one, with the autoscaler left to work: each load's Pods, utilization, wait, p95 and cost an hour, and every class measured against its objective.

Everything about scale is data: `data/scale.json` holds the tiers, every setting with its choices and where its value is read, the twelve rules that raise findings (each with its repair), the classes, the stages with their exits, and the load model; `data/platform.json` holds what sfx-api's files say the platform is, read by `scripts/platform-read.mjs`. Nothing in the code names a tier, a setting, a rule, a class or a stage. A setting not yet in force on staging (stage 4's and 5's) is drawn and changed as the strategy declares it.

`?scene=scale` plays it: today's platform and its one request Pod; the load test at today's cost, where that one Pod refuses nearly every request at 10K users and C (capacity) says why; stage 4 (Valkey for shared state, the vault on zonal Filestore with one writer, the Gateway that drains and compresses, the request tier on a rolling update with a disruption budget and its limit at its request) applied tier by tier, until its exit holds; stage 5's cluster, workers, singletons and autoscaler; then the load test again. At today's cost 10K users take all 800 Pods the tier may have, about $200 an hour, and the reads still miss; at stage 2's proposed cost they take 25 Pods, about $10 an hour. L1 stays missed there: stage 2's p50 of 50 ms, under the tail staging measures, comes to a p95 above L1's 100 ms.

Each step names its capability, with its mark. Served today: `publish-host-capabilities`. The catalogue must add `estimate-gcp-cost` (a configuration priced line by line with the Cloud Billing Catalog's prices, below), `read-gcp-sku-prices` (those prices, through the estate's `http-exchange` with the vault-held Google credential), `read-gcp-platform` (the cluster's objects, Pods and settings as they run), `plan-gke-workload` and `apply-gke-workload-plan` (a workload's change as a server-side dry run kept by digest, and applied only from that plan), `plan-infrastructure`, `apply-infrastructure-plan` and `read-infrastructure-state` (the OpenTofu's, for which the estate holds infrastructure plans today), `read-gcp-cost` (from the billing export), `run-declared-load-test` and `read-service-levels` (each class as measured, landed in the ledger). What each does is in `data/kinds.json`, and a step's popup says it in full.

## The estimate: Google Cloud today beside the configuration you make

The owner, 2026-12-09: “build the scenes and screens where the user can get estimated amount vs current Google Cloud configurations.” And: “We need scenes for scaled up vs scaled down.”

**Estimate the cost** (Google Cloud's lens, or its month on any tile) opens the estimate one level under Google Cloud. Today's configuration and the one being estimated are priced by one bill (`data/scale.json` `bill`), so the month a tier shows on Google Cloud and the estimate can't disagree.

- **The bill is data.** Each line is a product on the bill, drawn by its logo, in its tier, on when its condition holds: the request, worker and singleton Pods, the forwarding rule, the bytes sent to clients, Cloud CDN, Cloud Armor, Memorystore for Valkey or Firestore, the vault's disk or Filestore, Azure SQL or Cloud SQL for SQL Server (vCPU, memory and the license, for at least four vCPU, twice with a standby but the license once), Cloud NAT and the cluster fee. Each term is a price times what it's paid for in a month: the Pods at rest all month and those a peak adds for its hours, the requests and bytes the traffic brings, a setting's value an hour, or a size the platform reads.
- **Every price says where it comes from.** Most are sfx-api's docs/scale, cited to the heading (`04-platform.md`, `06-database-engine-decision.md`, and the 8.9 times compression measured in `02-data-in-motion.md`), and `check.mjs` holds every citation to a heading that exists. Seven aren't in the docs (the disk, Memorystore, Firestore, Cloud CDN and Cloud Armor's three), so the design marks them as its own assumptions. Each price also names where the Cloud Billing Catalog keeps it (`sku`: its service and SKU), and once the active catalogue serves `estimate-gcp-cost` every Google price is read from there; Azure SQL, which isn't Google's, stays as Azure billed it. A line's lens says on the screen where its prices come from: the Cloud Billing Catalog, sfx-api's docs, or the design's assumption.
- **The canvas.** The month (today, estimated, the difference, the peak), then **scaled down beside scaled up**, then the bill as a card for each tier holding its lines (a bar for today and one for the estimate, on one scale), then each declared load under both, with its Pods, its cost an hour and the classes it meets.
- **Its choices.** Start from today's configuration, what's staged, or a stage of the roadmap with every stage before it done (each stage says what it sets, `stages[].set`, and stage 2 brings its cost of a request). Choose the peak and its hours a day, a request's cost, and a committed use discount (28% or 46% off the Pods that run all month; the Pods a peak adds stay at list price).
- **Change any setting in it.** A line's or a tier's lens lists every term with its price and source, and the tier's settings to change the estimate only. The rules are held to the whole configuration estimated, so a finding shows in the lens with its repair, one click, in the estimate. **Stage this change** opens the tier's editor on Google Cloud with the estimate's values, to plan and stage as any other change.
- **Scaled down, scaled up.** The platform at rest between peaks beside it at the peak: every tier's Pods, every Pod a dot, and what the whole platform costs an hour held at each end, today's beneath. Its lens holds the settings that scale it, tier by tier (`bill.scaling`: the request tier's floor, zones, what it scales on, how far, its target and its Pod's size; the workers' floors and queue; the singletons; GKE's version), with the peak, its hours, a request's cost and the commitment beside them.

Four scenes play it:

- `?scene=estimate`: today's bill, a line hovered, the vault's disk priced by the design's own assumption; stage 4, then 10K users for four hours a day, stage 5 at stage 2's cost of a request ($2,485 a month) and at today's ($25,832), stage 6's Cloud SQL ($596 against Azure's $410) with a standby, and a one-year commitment; then, from today, the vault on Filestore, its finding repaired in the estimate, staged on Google Cloud, planned and priced against today.
- `?scene=scaled-up`: today scales neither way (one Pod, $0.85 an hour at rest, $0.89 for 10K users it mostly turns away); stage 5 falls back to $1.40 an hour and scales up to 25 request Pods and 67 workers at $13.45 an hour; a cap of 16 Pods, a smaller peak, and eight hours a day scaled up at $3,951 a month.
- `?scene=scaled-down`: stage 5's floor, the C# workers scaled to zero on GKE 1.37, one request Pod too far down (its finding and repair), smaller Pods, a commitment on the floor, and an hour a day scaled up at $1,076 a month.
- `?scene=real-prices`: how the catalogue gets the real prices. Seven prices are the design's assumptions, because nothing reads Google's prices yet. Two capabilities are developed in the catalogue, from the catalogue's own **New capability**:
  - `read-gcp-sku-prices`, answering from the estate's `http-exchange` (one request with a credential released from the host vault, here the Google credential), on GET /gcp/prices, with a fixture for us-east4 in dollars and the seven services the bill draws on;
  - `estimate-gcp-cost`, answering from it and pricing the bill, on POST /gcp/estimates, with a fixture that prices today's configuration at 10K users for four hours a day.

  The change set is published and activated: all 30 capabilities compile, both fixtures hold, the pointer moves. Google Cloud then shows both as served, and the estimate reads every Google price from the Cloud Billing Catalog, each line saying which service and SKU it was read as. Then it puts **SQL Server on Azure today beside Cloud SQL tomorrow**: from stage 6, the Cloud SQL tier’s lens shows Azure SQL at $410 a month as Azure billed it, Cloud SQL for SQL Server at $596 priced from Google’s catalogue (4 vCPU, 16 GiB, Standard, one zone), and the difference, $186 a month more. Most of it is the license, $380, billed for at least four vCPU: at 2 vCPU and 8 GiB Cloud SQL is $488, $78 more than Azure, and a standby in a second zone brings it back to $596. A tier’s lens now shows each of its lines as a tile, today beside the estimate with where each price comes from, and the tier’s difference. Neither capability needs anything the estate doesn't declare: `http-exchange` and the vault-held credential exist today. The design simulates the catalog's answer with the prices it already holds; the build reads Google's.

**New capability** opens on the catalogue from wherever the top bar's button is pressed; before, it did nothing outside the catalogue and its circuits.

`check.mjs` replays each one and holds every amount a beat says to the screen it leaves, cents and all. It also holds what each must show: the estimate starts as today and stages the estimate's own values; today scales neither way and stage 5 scales up past its floor; each step down costs less an hour, the workers reach zero, and too far down raises a finding its repair clears; and the estimate assumes until both price capabilities are activated with their fixtures, then reads every Google price.

## A consumer's needs: the coding agent's thirteen use cases

The owner, 2026-12-10: “create the design scene and screens that show how all the foundational invariants and deterministic authoring capabilities and be created directly in the sfx-platform so that the coding-agent (designs\coding-agent\README.md) can achieve all 13 use cases (design scenes and screens) successfully.” And: “there is no limitation on what we can do so don't limit the scenes.”

**Consumers** sits in the view bar beside Its circuit, and as a row on the catalogue's canvas. A consumer is a product that runs on the catalogue. Its canvas shows its use cases on top, then everything they need underneath. The needs are grouped into a lane for each way a need gets made.

The consumer is data: `data/consumers/coding-agent.json`, under `contracts/consumer.draft.schema.json`. Its use cases and needs come from its own design, read by reference:

- each use case is one of the coding agent's scenes (`designs/coding-agent/data/story.json`);
- its needs are the coding agent's own, plus the ones it shares with circuit maintenance (`designs/circuit-maintenance/data/needs.json`).

There are five ways a need gets made, one lane each:

- **A capability** answering from an estate capability, with fixtures taken from the coding agent's own examples (a file a fixture reads is held by its sha256). **Make** opens the catalogue's own New capability, already filled in.
- **A foundation**: an addition to a contract the catalogue publishes. The contracts are the scenario circuit, SEJ, the profiles, the runtime and OV3's turn. The addition is shown in colour, with its fixtures. A generation now carries its foundations in its manifest, each by digest, and activating it runs every foundation's fixtures on every kernel.
- **SQL**: a store in the estate or identity database. **Make** opens it in SQL as a script, run with F5 batch by batch.
- **An authored capability**: author-capability writes the declaration whole, and the estate stores it as given, against its digest.
- **The consumer's own screens**: what the coding agent draws itself.

A use case can run once every need it relies on is served: the needs its own steps show, plus the conversation needs that every use case has. Select a use case and the needs it relies on light up. Select a need and the use cases that use it light up. A need's lens says:

- what the need is, where the coding agent needs it, and how it's made;
- where it stands: open, staged, published or served;
- its fixtures, contract and kernels, and the objects it creates.

**Open in the coding agent** opens the coding agent's own scene at the step that needs it.

Four scenes play it, chained: each one starts where the one before ends (`start.after`), and each one ends with everything it made served.

- `?scene=agent-conversations` (27 steps): the identity database's conversation store, run in SQL (the `agent` schema, four tables, two procedures and a grant). Then the nine conversation capabilities, OV3's turn (checkpoints, pins, each step told as it lands), read-declaration and verify. Published as generation 21 and activated: 3 of the 13 use cases can run.
- `?scene=agent-authoring` (14 steps): the estate's one store (`store-declaration`, answering STORED, UNCHANGED or STALE_DIGEST), author-capability and search-catalogue, as generation 22. Then `sql-database-writer` is authored by author-capability and stored by the estate: 6 of 13.
- `?scene=agent-code` (10 steps): decimal arithmetic in SEJ, reading code into a circuit, and running code on its examples, as generation 23: 10 of 13.
- `?scene=agent-repository` (20 steps): five additions to the circuit contract (a when step, a step unit, a schedule, a step with no provider, a pinned group), SEJ for text, time and order, the profiles, the in-process runtime, three repository capabilities and the project store, as generation 24. All 13 use cases can run and all 38 needs are met. It ends on the use case that relies on the most: reuse.

`check.mjs` holds each consumer to what it names: every need is made exactly one way, every step it cites exists, every file it reads matches its digest, and every SQL script creates the objects it says. It holds each scene to its end too: what the scene makes is served, nothing is left staged, more use cases can run than before, and the last scene of the chain has every use case ready.

## The hard parts, authored

The owner, 2026-12-10:

> The hardest part is **declaring the underlying capabilities that make each catalogue command genuinely executable**. Publishing and activating commands is straightforward. We've proven that through generation 49. The remaining complexity lies in the declarations behind them.
>
> | Command | Main implementation challenge |
> |---|---|
> | `author-capability` | Compile, validate, compose and store complete declarations with authoritative digests. |
> | `verify` | Execute declared scenarios across supported languages and retain comparable evidence. |
> | `run-code-on-examples` | Safely evaluate supplied code and capture actual outcomes. |
> | `read-repository-into-circuits` | Derive capabilities, dependencies and circuit groups from an entire repository. |
> | `run-application-on-examples` | Verify application behavior across interconnected capabilities. |
> | `propose-repository-change` | Demonstrate behavioral parity and produce an authorized pull request. |
>
> The other significant challenge is the agent's own decision-making. We proved that it can resume a retained objective, but after 64 turns it still hadn't answered the lease question. Its selection and fulfillment declarations need improvement.
>
> **There is no architectural ambiguity.** All of this belongs in catalogue and estate declarations. The API host and SDA kernel remain unchanged.
>
> I've spent too much time validating existing functionality relative to implementing the missing declarations. That balance needs to change.

The owner corrected the table's last row on 2026-12-11:

> That pull request idea must have been invented by the agent that addressed my request for the parity between desktop and web application. A pull request process has not been introduced as a desired design element by me. I know what fuels my fire, and it is certainly not more friction. When the time comes that we need to integrate the pull request process, then fine. I'll gladly do so because I will see an immediate need for the end user. But at the moment, we have enough overhead.

So the design carries no pull request process until the owner calls for one. `propose-repository-change` shows behavioral parity (`show-behavioral-parity`, the capability it calls) and hands the person the change, written into the repository the code came from with its tests passing. Nothing is opened, nothing waits for a review, and there is no branch.

And: “Create a scene for each of these and show how they get authored in the API catalogue maintenance screens.” “The scenes will be used as a deterministic guide for the sfx-platform agent.” And: “whatever scenes have circuits needs to show how the user can click on a circuit component and reveal it's SEJ.”

Each scene authors the capabilities a catalogue capability calls, by one flow, in these screens, chained after the coding agent's four. The flow is data: the tabs, the panels each shows, what a person types or pastes for each expression, what must hold before Stage and the light a new part gets are `data/flow.json` (under `contracts/flow.draft.schema.json`), and each capability is a `declarations` entry in `data/consumers/coding-agent.json` (under `contracts/consumer.draft.schema.json`): its contracts, the kind of provider each call step binds and the outcome each example ends at, with its SEJ kept once, in its source `data/sej/<id>.json` under circuit maintenance's `contracts/sej-source.draft.schema.json` (its inputs, each step's expression with the provider it calls, what selects each outcome, and the examples every expression is previewed on). A scene says what each beat does to the SEJ as data: the sources on the screen when it starts (`sejWorld`: the capability each capability is bound into, its call step bound to nothing that runs yet) and each beat's edits (`sej`, under circuit maintenance's `contracts/sej-edit.draft.schema.json`), written from this design's own data by `scripts/sej-migrate.mjs` and replayed with `node designs/circuit-maintenance/scripts/from-sej-try.mjs --edits <scene>`. `js/declare.js` and `js/declare-draw.js` are the generic engine that reads them (a panel registry keyed by the names the flow gives, nothing about a capability, a tab order or a requirement). The circuit is drawn by the circuit maintenance design's own engine (`layoutCircuit`, `drawCircuit`) from its `from-sej.js`, never a drawing of this design's.

1. **The gap.** On the capability's need in Consumers, **Run it on its fixture**: the capability is served, and its circuit holds at the step that calls a capability the catalogue doesn't declare.
2. **Author the capability, the expression first.** **Author the capability** opens its editor on its contract (its id typed, each given field with its schema, its outcomes), because the expressions read it. Then each expression is typed, or pasted when it is long, into an editor field in colour, and **Resolve into the circuit** reads it: it must be the next expression the capability is written with, and the circuit beside the editor is `circuitDocOfSej` of the expressions resolved so far, drawn by the circuit engine (the given fields, the event, each call as a transformation slot composing its request and an invocation slot sending it to the provider bound there, each value on a transformation slot, each outcome), the parts the last expression created lit and brought into view, so the person sees the circuit the expression made rather than the emptied field. The expressions create the circuit, in that order, never the circuit the expressions. Naming the capability creates it with its inputs and examples and no expression; each expression is a step or outcome edit with exactly the text typed or pasted. What each step did to the SEJ is circuit maintenance's strip (`stripOfWorld`, `stripHtmlOf`), at the head of the lens under that step's work as soon as it is played: each change at its pointer, before and after, what it put on the circuit, and every changed expression worked out on each of the source's examples.
3. **Check it before anything is staged.** Every operator is one of the kernels' 48, every provider exists, every contract and selection holds, every fixture ends at its outcome on the kernels' evaluator, and the declaration's digest is minted over its canonical JSON.
4. **Bind it as a provider, the fractal.** The capability becomes the provider of a call step: its circuit arrives in that step's slot through its port (its given contract), drawn before and after side by side with `bindAsProvider`, and the catalogue capability's circuit is pinned to its digest. The beat that binds it carries the edit that names it as the provider of the catalogue capability's call step, so the strip shows the binding too. When a catalogue capability needs more than one capability, each is a declaration behind it in order: a capability that is the provider of another's call step is authored first (`providerOf`), staged, and the later one binds it in its own step the same way, then is bound into the catalogue capability's call step. The engine's one capability per need stays: the need has one make, the catalogue capability.
5. **Land it.** Stage, publish, activate: every fixture of every capability passes, the capability it calls and the one the catalogue capability gains included.
6. **Run it again.** The capability ends at a real outcome, each step worked out. Clicking any component of the capability's circuit (a step, an outcome) reveals its SEJ in colour with its preview.

`check.mjs` holds each declaration: every source holds `sej-source`; every beat whose action writes SEJ (`data/flow.json` `builds`) carries edits, they apply to the scene's world at that beat, each changes something and is drawn under the beat's work by the shared strip, and what the beat types or pastes is exactly its edits' expressions; the circuit the editor draws at every beat is `circuitDocOfSej` of the scene's own world at that beat; a declare scene's edits end at each capability's source, bound into its catalogue capability's call step; every circuit document is `circuitDocOfSej` of its source and holds the circuit contract, each provider of a call step is declared, for the same catalogue capability, before the capability that binds it, at every beat of a scene the circuit drawn is the one the expressions resolved so far create (typed or pasted text equal to the next expression, one resolved at a time, none resolved that was not typed), every bind beat draws what `bindAsProvider` gives (slot, platform, port and the circuits before and after), its checks, its fixtures on the evaluator, its pin applied to the catalogue capability's own circuit (which still holds the circuit contract), the catalogue capability holding before it and ending at its outcome after. A language or kernel named on a fixture is drawn with its own mark from `data/scale.json` `languages`.

- `?scene=declare-compose` (26 steps): `compose-declaration`, behind author-capability. Compiles the SEJ against the kernels' operators, composes the declaration whole, mints its digest and checks every outcome has a selection: composed, incomplete or not compiled.
- `?scene=declare-sandbox` (21 steps): `run-in-sandbox`, behind run-code-on-examples. Runs the triage file in Node on its eight examples with no network and keeps what each returned or raised: ran or not run.

Capabilities are written as SEJ too. The template a new capability starts from is its source (`data/kinds.json` `templates[].source`, shape `command` in circuit maintenance's `data/sej.json` `derives.shapes`: the request composed by `prepare`, the call through the generic capability invocation, the answer), its id and target filled from what is typed, and its circuit is what `circuitDocOfSej` resolves that source into, never a circuit of this design's. Every beat that adds one carries the `create` of its source, and the new-capability editor shows what each field typed or chosen did to it with the shared strip. An authored make (`sql-database-writer`) keeps its SEJ once in `data/sej` too, handed to author-capability whole, and the beat that authors it creates it. A declare scene's catalogue capability starts as its own source with its call step not yet bound, and ends as the source its circuit was created from, the capability bound in its call step.

The beats that carry SEJ edits, per scene: declare-compose 11 of 26, declare-sandbox 7 of 21, declare-kernel-evidence 6 of 20, declare-groups 7 of 21, declare-application 9 of 23, declare-parity 9 of 24, declare-selection 16 of 37 (the name, each expression, and the bind of the capability its catalogue capability calls); agent-code 2 of 10, agent-conversations 11 of 27, agent-authoring 3 of 14, agent-repository 3 of 20, catalogue 1 of 19, real-prices 2 of 20, retire 1 of 9 (each catalogue capability added, the capability it calls authored, the catalogue capability retired). The authoring template (`author-declaration`) is SEJ too, in the `author` shape (each call's request composed by a step named for it). A circuit read from sfx-api stays as read, since the scenes only show it, except the one retire takes out. That one's source is its operations as read, each naming the port it calls with no expression, and the retire beat drops it. Clicking any part of a circuit reveals what it holds, read from the circuit itself by circuit maintenance's `revealOfDoc`.

## Publishing any number of capabilities

**2026-12-17, asked by sfx-platform** (its `docs/request-catalogue-publishing-design-2026-12-17.md`, quoting the owner): “We need to be able to publish one capability at a time. We also need the ability to publish two at a time, three at a time, and so forth. The publishing process should not force the entire catalogue to be published. We need full flexibility of publishing capabilities to the catalogue, without running into memory issues and other friction. Capability publishing needs to be cheap, fast, and inexpensive as it relates to time and resources.”

The **Publishing** tab (`?view=publish`) draws the catalogue as its store keeps it, on one canvas with three rows:

1. **Generations.** Every generation the store keeps, each by its digest, the pointer on the active one. A candidate, a refused one and a rolled-back one each look like what they are.
2. **Staged.** The drafts a person can stage (the Foundry's three source capabilities and their three twins, read whole from their forms), and what each person has staged, ticked to go together or left to wait.
3. **Capabilities.** The active generation's index: each capability by its document's digest, its route, its fixtures and its own scenario circuit. Nothing else of a document is read until it is opened.

The lens beneath shows one thing: what a request sends, a generation and its activation plan (and once it is active, every kernel answering from it), a run and its receipt with its cost, a capability with its route, fixtures and the documents the store keeps for it, or who is publishing. With nothing open it shows the pointer, the reads, the image that serves and the service levels board. Only Publish, Activate and Roll back admit a run (`data/publishing.json` `admits`). Every read the page makes is one of the catalogue's reads (`reads`), and admits nothing: Read again included.

### Bound to the capability catalogue contract

On 2026-12-17 sfx-platform made its capability catalogue contract binding (its commit `6bbdbe83`, `docs/sla/capability-catalogue.md`): the store's schemas pinned by digest, the reads each page may make, and each objective's measure, judged from a dated ledger. It found the adopted design's cost strip judging by rules of its own (CAT-SIGNALS), Activate withheld for runs with no receipt (CAT-STATE), both pages reading the whole catalogue (CAT-PAGES), and no reason in the plan for evidence under another image (CAT-PLAN). Its next commit, `1f5d10a8`, gave each objective its feasibility: the best it can reach with the intended design built on today's host and kernels, what the person sees at that best, whether that is acceptable (proposed), the options not yet taken with their owners, and the evidence, each figure linked to the line that retains it. The design now holds to that contract on its own screens:

- **One judge, four states.** `data/publishing.json` `objectives` are the contract's ten service levels, each with what it observes (`of`, `where`), what qualifies an observation (`within`), its checks and its quantile. `js/publishing.js` `judgeOf` decides every figure the page draws: it holds at or under its target, misses past it, is not verified when nothing read shows it or it falls outside the objective, and is not available yet when what it needs isn't published. Nothing else on the page judges a figure.
- **The cost strip.** A run's time is judged by its operation's objective: a publication by 20 s, an activation by 60 s for 10 fresh fixtures or fewer, a roll back by 10 s. Its largest delivery is judged by half the kernel's 195 s limit, and what it held by the 8 GiB the Pod requests. Beside its time is what passed before admission, the request carried through the API host: the person waits through it, and the receipt doesn't count it. Pressing a judged figure opens its objective's reach. The store's own runs are judged by what their v1 receipts show: the bytes written, kernel time and memory are not available yet, except the two deliveries that failed (they miss) and the peak activation (it misses). The one run whose click was measured (`e8718364`) shows its 63 s before admission.
- **The service levels board.** The overview draws every objective over what the page observed since it opened (its reads, its opening, its runs, each pointer move), with the four states and what each means above it. Each tile also names what the objective can reach, one of four verdicts drawn beside the states. Its popup names what the objective says, how many observations it judged, the whole form's figure from the store's runs, its best and what the person sees there, and the requirements it depends on.
- **What each objective can reach.** Each objective in `objectives` carries sfx-platform's feasibility record (`feasibility`). `js/publishing.js` `reachOf` computes its verdict by the contract's rule, and the data never writes one. It is reachable when the best's high is within the target, narrow when only its low is, not reachable otherwise, and unverified while any evidence is assumed. Pressed, a tile opens its reach on one screen. A bar for each check shows the best as a band, the target as a dashed line and what this page observed as a dot. Then come what the person sees, whether it is acceptable (proposed), each option not yet taken with its owner's icon, and every figure behind the verdict with its class and where it is retained: a line of sfx-platform's record, this design's own data at a pointer (the check holds it to the quote), or a run the store keeps, pressed to its lens. On 2026-12-17, Page, Activate, Every kernel and Nothing blocked are reachable. Discover is narrow. Open a document, Publish and Roll back are not reachable. First request and Headroom are unverified: they assume the store's read of one object and the Pod's memory at rest, which nothing retained measures.
- **What every publisher operation pays.** Beneath the board are three figures. Today's Read again, a run of the publisher's read operation, wrote nothing and still took 25.2 s from admission (run `f7c50fdd`, pressed to it): every Publish, Activate and Roll back pays that first, so 20 s and 10 s are not reachable through the publisher. An activation today waited 63 s between the click and its admission (`e8718364`). A warm request through the API host costs 0.84 s.
- **The simulation follows the evidence.** Every publisher run starts from that floor, read from the run in `data/runs.json`. A read or a request through the host costs a warm request plus the host's measured cost per byte, the slope between answers of 181 KB in 5.4 s and 715 KB in 10.6 s. The same cost carries a request to admission, and for a whole-catalogue request it gives the minute the store measured. A page first draws after the shell's 1.9 s with the pointer and the index read two at a time, and its history fills in after. A kernel reads the store inside the cluster at the store's own read (assumed, as First request's evidence says) plus the bytes. So no scene shows a figure the evidence rules out: the check holds that no run misses an objective that is reachable or holds a run objective that is not, at every beat, on the board and on every receipt.
- **Four reads to open, and a document when it is opened.** The page opens on the pointer, the index (each capability's entry, about 0.4 KB a capability, 33 KB in all, with no outline), every outline at once (241 KB, kept by its document's digest, so Read again reads none it holds) and the receipts (85 KB). It first draws in about 3.5 s, against the 5 s objective, and the index read alone misses its 1 s at about 1.2 s, inside its narrow best. Read again reads them again and admits no run.
- **Nothing waits on a receipt.** A run with no receipt may still be writing until the delivery limit has passed, and is settled after it. Nothing is withheld for it, and the board's Nothing blocked objective holds.
- **Who publishes.** The top bar's person opens who is publishing. Only an operator stages, publishes, activates, rolls back or retires; a reader sees everything and is offered none of those.
- **A pointer move across the cluster.** Once a generation is active, each kernel's logo says when it answered from it: the pointer read on its 10 s refresh, then the index. A first request reads only the documents the move changed.
- **Another image.** Every observation names the image it ran in. Evidence under another image than the one the cluster serves runs fresh (`revision`), and a roll back checks its evidence ran in the image that serves now.

The targets are the contract's, and sfx-platform proposed them for the owner to confirm: 1 s for the index or one document, 5 s for a page, 10 s for a roll back, 15 s for every kernel to answer, 1 s added to a first request, half the delivery limit, 2 KiB a capability. Publish's 20 s and Activate's 60 s are the adopted design's. Each is a number in `objectives`, and the screens follow it when it changes. With the evidence, sfx-platform proposes resetting Discover and Open to 1.5 s, Page to its first draw, Publish to about 45 s and Roll back to about 30 s: each objective's `acceptable` says so, and the owner decides.

### Capability, query and command

On 2026-12-18 sfx-platform asked the designs to say capability, query and command as its product contract now does (its `docs/request-capability-vocabulary-design-2026-12-18.md`, read at this repository's `bcf2ad57`). Capability invocation is the invariant; what varies is how each operation runs. The design answers it this way:

- **Every entry the catalogue serves is a capability.** Where the estate's capabilities share the screen it is the *catalogue capability*, and what it calls is *the capability it calls* (the estate's, or one authored for it). *Command* names only an operation's intent: Publish, Activate and Roll back are commands, and so is sending a run. The SQL view's "Commands completed successfully", its keys and menus, and the dock's commands are the interface's own and keep the word. Every identifier keeps its name: `commands`, `command`, `"kind": "command"`, `"shape": "command"`, `bytesPerCommand`, the `cmd:` and `command:` targets and every file name.
- **New capability.** The top bar's button, its editor (*A new capability*) and its Add are capability.
- **Every route shows its operation.** `data/kinds.json` `operations` gives the product contract's four characteristics (intent, execution mode, execution history, result access) for its three operations: a synchronous query (a GET on a declared route: query · synchronous · transient · response), a synchronous command (a POST on one: command · synchronous · transient · response) and an asynchronous invocation (no route of its own, a run through `POST /runs`: command · asynchronous · durable · retrieval). `js/model.js` `operationOf` reads them for a route by its method, and they are drawn wherever a route is: the capability's Operation tile and its popup, a draft's and an active capability's route in Publishing, and a consumer's how line ("GET /conversations, an operation of list-agent-conversations (query · synchronous · transient · response)"). A route that answers as a stream says so on its record (`result: stream`, follow-agent-conversations). A route in the index has only a method and a path today, so the index declaring each operation's characteristics is one of the needs below.
- **Read again reads.** It re-reads the pointer, the index, the outlines it lacks and the receipts as synchronous queries, and admits no run. It replaces today's Read again, a run of the publisher's `read` operation that wrote nothing in 25.2 s (`f7c50fdd`); that run stays the measured floor of every publisher operation, named as today's run wherever it is drawn. The page draws no action of its own for the publisher's read: what its receipt reports, the pointer and what the active generation holds, is what the queries answer.

### The eleven scenes

| Scene | What it shows | It ends |
|---|---|---|
| `publish-open` | Opening the catalogue reads the pointer, the index, every outline and the receipts, and a document only when it is opened; the service levels board judges what it observed; Read again reads, and admits nothing; a reader is offered nothing that changes anything | every read counted against the whole form, a reader at the screen |
| `publish-one` | One capability with its own fixture: staged, sent, activated, every kernel answering from it | its generation active, each figure judged by its objective |
| `publish-several` | The Foundry's six: two of six published while four stay staged, then the other four | both generations active, nothing staged |
| `publish-verify` | What activation verifies and why: the change, a caller, a reader of shared state, an unknown dependency, another authority, empty answers, a moved route; the rest reused by run and revision, the refusal-only counted apart | the refused candidate kept, the add and the route sent alone and active |
| `publish-revise` | A fixture-only change, a retirement that sends only a name, and a revision back to a document the store keeps, sent by digest | the revision active, its cost tied to its own change |
| `publish-two-people` | Two people at once: the second is refused with what moved, rebases, and is refused again with what conflicts; nothing is lost | the conflict dropped, the rest active |
| `publish-failed` | A lost connection, the kernel limit the whole-catalogue form passed, and a document nothing proves: runs with no receipt settle and block nothing, a retry answers by its key | nothing blocked, Publish not verified for the run it couldn't time, the next change active |
| `publish-rollback` | Back to a verified generation, checked first (its evidence in the image that serves now) and verified again by nothing; it misses roll back's 10 s only by the publisher's floor | the earlier generation active |
| `publish-cost` | The largest revision there is, then the smallest change, each beside what the store's own publication of it took, the store's runs judged by what their receipts can show | both active, every cost in view |
| `publish-release` | A new image: a change runs every fixture fresh once, outside the activation objective; a roll back across the release is refused; the next change reuses everything again | the next change active, its activation within 60 s |
| `publish-reach` | What each objective can reach: the board's verdicts, what every publisher operation pays, a narrow objective, the publisher's floor that rules out Publish and Roll back, the options and their owners, the two figures nothing measures; then a publication, an activation and a roll back each judged as their evidence says | the earlier generation active, every objective with its verdict and its evidence |

Each ends with nothing staged, no candidate waiting and no run open, and the check holds it there (`scripts/check.mjs`, `publishingHolds`). Every request, plan and receipt a scene makes is held to its contract at every beat, and no run and no board contradicts what its objective can reach. The check also holds the cost strip to the contract's rule: every figure it judges holds at its target and misses one past it.

### What activation verifies

The plan (`contracts/plan.draft.schema.json`) is made against the generation the candidate follows and the evidence it left. A capability's fixtures run fresh for the first reason that holds:

- **Changed:** its document changed, so every fixture runs.
- **New fixtures:** only its fixtures changed, so only the new ones run.
- **Route moved:** its success fixture runs addressed by the new route.
- **Calls a changed one:** a call it makes reaches a capability that changed or is retired.
- **Shares state:** it reads what a changed or retired capability keeps (`data/publishing.json` `shared`).
- **Unknown dependency:** an invocation in it names its target only at run time.
- **Another image:** its last evidence ran in another image than the one the cluster serves (`publish-release`).
- **Another authority:** its expected answer depends on who runs it, and its last evidence ran under someone else (`authority`).
- **Incomplete evidence:** its last answer was missing, empty, not a pass, or other than it expects. An empty answer is never a pass.

Every other fixture is reused, naming the run and revision it came from. A capability proven only by refusals, or by nothing, is counted apart, never as a pass. A candidate is refused before anything runs when a retired capability still has a caller (`CALLER_BROKEN`) or a reader (`SHARED_BROKEN`), or when a changed capability has no success to prove it (`NO_SUCCESS_PROOF`). Publish refuses before anything is written when the pointer moved (`HOST_CATALOG_CHANGED`, sfx-api's own code, then `CONFLICT` on rebase) or a route is taken (`ROUTE_TAKEN`). The board draws every tie on one screen: numbered, its expected end lit on the capability's circuit, last time's or the activation's observation beside it.

### Contracts, words and data

- **Contracts:** `change-request` (`host-catalog-change.v2`: any number of changes against a basis, named by an idempotency key), `receipt` (`host-catalog-receipt.v2`: writes by digest, the plan, fixtures fresh, reused and apart, refusals and cost, a roll back's checks), `plan` (`host-catalog-activation-plan.v1`: every observation names the image it ran in), `publishing` (the objectives, their values, the reads and the people), `active`, `runs` and `staged`.
- **Words:** `data/surface.json` `publishing`: every state, cost and refusal the page says, the four signal states and what each objective says.
- **Read from the store** (read only, run on 2026-12-17):
  - `scripts/active-read.mjs` writes `data/active.json`, as your gcloud sign-in. It holds the pointer, every generation's manifest back to 78, and the active index: an index, never a copy.
  - `scripts/runs-read.mjs` writes `data/runs.json`, as the owner's CLI session. It holds every run of publish-host-capabilities and each receipt.
  - `scripts/staged-read.mjs` writes `data/staged.json` from the Foundry's forms, a copy passed as an argument.
- **Simulated:** the design admits no run. Each publication and activation is worked out from the store's own sizes. Kernel time is fitted to the one measurement there is: generation 79's activation (`measured`; `js/publishing.js` `ratesOf`).

### What publish-host-capabilities' exception must cover

The publisher stays in the image. Its exception must cover what `data/publishing.json` `exception` lists, each with why:

- the v2 change;
- idempotency by key;
- an index by digest;
- the activation plan;
- one delivery per request and per fixture;
- the conditional pointer;
- roll back by its checks, its evidence in the image that serves now;
- the receipt and its cost;
- authority and image named on every observation;
- each capability's outline written by its document's digest.
- each route's operation, with its four characteristics, declared in the index.

### What the store showed on 2026-12-17

- Generation 83 holds 77 capabilities, not the 83 the request counts.
- Four runs have no receipt: `cb106d23`, `eb4050ef`, `799cb6b9` and `9fda3e5c`. The last two are the whole-catalogue form past the kernel's 195 s delivery limit. All four are settled past that limit, and in the design none of them blocks anything.
- Two empty answers were recorded as passed: `read-estate-sql-inventory` and `read-active-host-catalog`. The plan verifies them fresh, and never as a pass.
- 46 capabilities are proven by no success: 34 only by refusals, 12 by nothing.
- Generation 83's own publication (`01969a2a`) was already a single-capability change, and it still took 269 s. Its activation ran all 96 fixtures in 535 s. `publish-cost` shows the same change in the shapes above.

## Readiness before publication

**2026-12-18.** sfx-platform's agent published the Foundry's capabilities one generation at a time, 90 to 93, and generation 93's activation passed all 100 of its fixtures, while none of the Foundry's eleven scenes could run. Its account named six steps that verification should take before anything is published. The owner asked for a design scene of each: “Create design scenes for all six scenes we need to establish”.

The **Readiness** tab (`?view=ready`) opens on the process itself: `verify-feature-readiness`, a capability whose SEJ (`data/sej`) draws the circuit along the top. Each of its six steps opens its stage in the lens beneath, and each step is a capability the catalogue would serve: `read-consumer-objective`, `resolve-dependency-graph`, `compose-isolated-catalogue`, `run-objective-scenarios`, a report computed from their answers, and `publish-host-capabilities`. The objective is the Foundry's design (`designs/sidefx-foundry`), and the basis is generation 93 as the store keeps it.

| Scene | What it shows | It ends |
|---|---|---|
| `ready-objective` | The eleven scenes translated into acceptance circuits in SEJ, the strip showing each source written. Connect's circuit carries numbered ties: the expected end read from the Foundry's record by pointer, the observed end the step it checks, an end-to-end tie waiting for GitHub | every scene translated |
| `ready-graph` | Every node each acceptance reaches, looked up in the store at 93 first: active, staged, in the change set, a kernel profile, a provider outside the catalogue, sfx-platform's. `make-working-copy` calls `lock-dependencies`, which nothing declares, so it is written as SEJ there | nothing missing |
| `ready-compose` | The store at 93 and the change set composed apart from the active catalogue, with a digest of its own. Declaration validation finds `make-working-copy.clone` reading `voEntry`, which nothing gives, and it is repaired as an SEJ edit | nothing found |
| `ready-scenarios` | All eleven run through a kernel on recorded answers. Connect and replace stop at `measures`: the accounting's digest was drafted over a serializer whose key order isn't fixed. Build's artifact tie read the step it checks, a verification gap, and is read from its record instead | every scene passing |
| `ready-report` | Each scene on the change set beside the same scene on 93 alone: eleven pass, and none on 93 alone. The basis's own fixtures, 100 marked passing, five of them with no outcome. The levels, and the four classes of what varied | the report made |
| `ready-publish` | The whole change set published as one generation. The receipt is lost, and asking again by the same key answers `ALREADY_PUBLISHED`, generation 94. Activation runs fresh only what the change touches or what has incomplete evidence, and reuses the rest from run `2451dc91`. Then the integrations are exercised, GitHub answering 502 and then 200 | every scene ready |

The scenes chain, each starting where the one before ends. The check holds each one at the stage it ends on (`readinessHolds`), and it holds the data once (`scripts/check.mjs`, "readiness:"). As drafted, the defects and the gap are each caught at their own level. Repaired, every scene passes and none runs on 93 alone. Published, activated and exercised, every scene is ready. `scripts/readiness-prove.mjs` prints every scene's run with each tie's expected and observed ends; `--hold` first holds every source and its examples, and `--drafted` and `--publish` play the other states.

### Three levels, four classes

- **Declaration:** before publication. The composition's contracts, expressions, bindings and providers. A name no input, step or binding gives, or a provider nothing declares, is a finding (`js/readiness.js` `structuralOf`).
- **Behavior:** before publication. Each acceptance runs on the composition, through a kernel, on recorded provider answers. A capability the change set holds as SEJ runs as itself and is never mocked. A tie's expected end reads only records, or a declaration other than the one its observed end reads. Anything else is a gap (`gapOf`).
- **End to end:** only after activation. A tie that names a real integration (GitHub, git, the Node and Java kernels, the model, the store) is judged on the run the activation exercises, and waits until then.

What varied between attempts falls into four classes, each read from its evidence (`data/readiness.json` `classes`):

- **Declaration defects:** same input, same result, caught before publication.
- **The environment:** a 502, and five of the publisher's 21 runs with no receipt. Each is retried by the same key, and its receipt is read again.
- **Verification gaps:** an expected end read from the step it checks.
- **The engineering process:** ten generations, 84 to 93, one change each. Here the graph is resolved first, and the change set goes as one generation.

### What each stage saves

The owner, 2026-12-19: “The design should never yield zero productivity gain.” Every stage shows its saving under its head as soon as it is done: the way before and this way, each as a bar. Pressing it shows the records both are read from, and each scene ends there. Nothing is typed. `data/readiness.json` `gains` names each stage's measure, and `js/readiness.js` `gainOf` works it out. The way before is the publisher's own recorded runs (`data/ready-runs.json`): 16 runs finished and 5 left no receipt over ten generations, 8 min 43 s on average to publish and activate one.

| Stage | Before | Here | Saves |
|---|---|---|---|
| Objective | 101 checks written by hand | 1 press | 101 checks you don't write |
| Dependency graph | 27 needs found one generation at a time | 1 pass | 27 needs known at once |
| Isolated composition | 1 more generation to mend what it caught | nothing published | 8 min 43 s |
| Scenarios | 2 more generations to mend what they caught | nothing published | 17 min 25 s |
| Report | 121 fixtures and runs to read | 1 report | 121 records you don't read |
| Publication | 24 generations, 3 h 29 min | 1 generation, 4 min 40 s | 3 h 24 min |

Publication's *Here* is simulated at the publisher's measured rates, with the lost receipt counted. The overview adds up the time saved by the stages done so far. The check fails a scene whose stage saves nothing.

### What the store showed on 2026-12-18

- Generation 93's activation (`2451dc91`) marks all 100 fixtures passed. Five answered nothing at all: `read-estate-sql-inventory`, `read-active-host-catalog`, `list-source-repositories-fixture`, `list-public-source-repositories-fixture` and `read-public-source-repository-fixture`. The report counts none of them as a pass, and activation runs them fresh.
- None of the Foundry's scenes runs on 93 alone. Seven stop at reading the repository, and four stop at the first page provider.

### Contracts, words and data

- **Contracts:** `readiness` (what is verified, against what, the defects and gaps as drafted, the integrations and the four classes) and `readiness-objective` (one scene's acceptance: its records by pointer, its fixture and its ties). Every SEJ source holds circuit maintenance's `sej-source`, and its own examples run through a kernel.
- **Words:** `data/surface.json` `readiness`. **Sizes:** `data/look.json` `readiness`, and the lens's splitter is `lens-ready`.
- **Read from the store** (read only, 2026-12-18): `scripts/active-read.mjs --back 10 --out data/ready-store.json` and `scripts/runs-read.mjs --out data/ready-runs.json`.
- **The Foundry's records:** each read where `designs/sidefx-foundry` keeps it, by pointer, and never copied.
- **Simulated:** nothing is admitted. The publisher is `js/publishing.js` on the store at 93, with the rates fitted to generation 79's measured activation.

### What the backend must add

- **The process's four capabilities**, each a catalogue capability admitted through `POST /runs`:
  - `read-consumer-objective`: a design's scenes and needs, by pointer.
  - `resolve-dependency-graph`: every capability, provider, kernel profile and contract the acceptances reach, resolved against the store at a generation, with what is missing.
  - `compose-isolated-catalogue`: the store at a generation and a change set composed apart from the active catalogue, under a digest of its own, with declaration validation.
  - `run-objective-scenarios`: every acceptance run on that composition through the kernels, the providers answering from records, each tie read off the run.
- **`publish-host-capabilities` takes a change set:** one generation for any number of declarations, its key, and verification that follows dependencies. The owner decided this on 2026-12-17 (“We also need the ability to publish two at a time, three at a time, and so forth.”). What is left is building it, as [Publishing any number of capabilities](#publishing-any-number-of-capabilities) lists (`data/publishing.json` `exception`).
- **The change set's declarations:** the 19 capabilities `data/readiness.json` `changeSet.proposed` names, with `lock-dependencies`, which the graph finds. Each is an SEJ source here whose examples hold. Their names are the Foundry's: each need names what meets it (`designs/sidefx-foundry/data/needs.json` `by`), and this view reads it there.
- **The kernel profiles:** `page-find`, `page-read-attribute` and `page-write-attribute` on Node, and `java-provider-call` and `run-original-program` on Java.
- **Three things the SEJ engine lacks**, each found while writing the acceptances:
  - a pattern read from data: `matches` takes only a literal, so `read-java-into-sej` folds the Foundry's rule patterns into two fixed ones;
  - the request a `runs` step hands a nested capability, so it can be tied (`calls.<step>.request` exists for a provider call only);
  - an index into an array in `lookup`.

### Cost

- **Bytes:** `data/ready-store.json` is 421 KB. It holds the pointer, generations 83 to 93 and the index at 93, with no document. `data/ready-runs.json` is 52 KB, `data/readiness.json` 5 KB, the eleven scene files 73 KB, and the 32 SEJ sources 193 KB. The Foundry records' values, read by pointer, add 284 KB to the page's bundle. None of it grows with the catalogue beyond its index.
- **In the page:** Run evaluates each of the eleven acceptances twice, once on the change set and once on 93 alone, and keeps the result by the world it ran on. Nothing reruns until a repair or a fill changes that world.
- **In the build:** each stage is one run, Publish is one, Activate is one, and the exercise is the activation's own run. Activation runs fresh only what the change touches. A composition and a run grow with the change set and the scenes, never with the catalogue.

## Icons are the guides

The owner, 2026-12-09: “Now, we got all those icons in the app, cloud storage, and workspace. Are we using all the SVG assets in our UI components to achieve that optimal UX?” They weren't: the design drew only the app's generic glyphs. And: “yes, make the tiles and roll it out”.

So each part is drawn with the picture its data names (`art`: an asset id of the infographic layer's retained artwork, the same files cloud storage keeps), else its glyph ([AGENTS.md rule 6](../../AGENTS.md)). A picture can be named anywhere in `kinds.json`, `scale.json` or `surface.json`; the bundle resolves each one, and `check.mjs` holds every one retained with its file (24 today). Every picture is true to what it stands for: a product's logo where the part is that product, an estate provider's emblem where that provider does the work.

- **The catalogue's host row:** sfx-api has the Google Kubernetes Engine logo (its cluster), with its four kernels under its name as .NET, Node.js, Python and OpenJDK. The catalogue store has Cloud Storage's (its bucket). In sfx-api's lens its kernels are a row of those logos; in the store's lens the bucket has Cloud Storage's.
- **Engineering:** Estate SQL and Identity SQL have the Microsoft SQL Server logo, Google Cloud its own, OpenTofu its own, Credentials the emblem of the host's vault file, and Releases Docker's (sfx-api's image is built from its Dockerfile). Declarations keeps its glyph: it is the circuit maintenance workbench, not a product. Each chip's popup names its area, what it does, what it holds and what is pictured.
- **SQL:** each database in Object Explorer and on the toolbar has the SQL Server logo, as SSMS draws its server.
- **Google Cloud:** the overview has the Google Cloud logo, and the cluster GKE's. The gateway has Cloud Load Balancing's, the request tier Kubernetes', Cloud Storage and Cloud SQL their own, and the vault the emblem of the estate's vault-file provider. A setting stands as the product it sets (the load balancer, Cloud CDN, Cloud Armor), or as the product its choice puts in place (Memorystore or Firestore for shared state, Persistent Disk or Filestore for the vault). Each choice in the editor carries its logo. Cloud SQL's lens shows where the databases are today: Microsoft Azure, with each database's size and the estate's saturated hours in its popup, reached through Cloud NAT.
- **Capabilities:** one the estate does today has the emblem of the provider that does it (OpenTofu's plan and apply with a vault-held Google credential, and SQL Server's batch). Every other capability has a glyph of its own.

A logo stands on a plate that sets it off: light behind a dark mark, dark behind a light one, as the mark sets record its colour. A tile that lists parts is a row of their icons: a class's tiers, a tier's classes, stages and capabilities, a Pod's kernels by language, sfx-api's kernels. Each icon links to its part. Its popup says what it indicates and floats above the icon (below it when there's no room), kept inside the window, so it never covers the icons beside it.

The fifteen logos this needed were made with the infographic layer's marks tool, in its company-stacks set ([its record](../infographic-layer/README.md#google-cloud-and-the-platform-fifteen-marks-for-the-api-catalogue-maintenance-design)). Valkey's is made but not drawn here: the shared-state choice is Memorystore for Valkey, so Memorystore's logo stands for it.

## What is sfx-api's, and what is the design's

- **sfx-api's** (read only, by `scripts/read.mjs`, from the sfx-api repository at the commit `data/catalogue.json` names):
  - each capability's document, route, callers, contracts and digest, and each capability's circuit as its document declares it;
  - the bootstrap the image keeps, and the installed providers;
  - the governed lane and the publisher's refusals, from `features/publish-host-capabilities.feature`;
  - the host and its store;
  - from the staging record (`deploy/gke/README.md`): every generation, run, rollback and the incident;
  - the identity database's objects (its `declarations/*.identity.sql`), and the commits since the image the cluster serves;
  - by `scripts/platform-read.mjs`: the cluster, its one Deployment's settings, the kernels each role runs, staging's traffic by class, the databases, the replayed cost of a request, a request's testimony and the store's publications (`data/platform.json`), from `deploy/gke`, `sfx-api.config.json` and `docs/scale/evidence`;
  - the strategy for scale (`docs/scale/README.md`), as `data/scale.json` declares it, each tier, rule, class and stage naming where in the strategy it comes from.
- **The estate's** (read only, by `scripts/engineering-read.mjs`, SELECT only): every object of the estate database with its type, size and digest, the record of SQL changes, and a summary of the declarations; and the few sources the scenes open (`data/sources`, each with its digest).
- **The repository's**: the OpenTofu files (read where they are kept, each time the bundle is made) and the credential references the documents, scripts and circuits name (by name only).
- **The design's:**
  - the screens;
  - the checks that find a refusal before anything is published (`data/checks.json`, one rule for each refusal the publisher declares, and one that refuses authoring through the estate's own writers);
  - the authoring shape of a new capability, and its `store-declaration` contract, which neither sfx-api nor the estate has yet: the backend must add it, as the circuit maintenance design's list of needs says (`designs/circuit-maintenance/data/needs.json`, read by reference; a capability that calls a capability on that list is found as a need, never refused);
  - a try, a publication, an activation and a rollback, each simulated by those rules, so nothing is published or served and no run ID is made up;
  - every engineering change, its preflight or plan, its apply and read-back, a stored credential and a release, simulated the same way: a design run ID is the digest of what ran, and nothing is changed anywhere;
  - Google Cloud's plans, applies and load test, simulated from `data/scale.json`'s load model (a request's cost, the kernels a Pod runs, the autoscaler's step and a node's start), never measured.
- **The circuit maintenance design's, by reference:**
  - the drawing, layout, lights, camera, morph and run engine (`designs/circuit-maintenance/js`);
  - its stylesheet;
  - its circuit contract.

  This design imports them and changes nothing there: one drawing and one contract for every circuit.

**In the build**, publish, activate, roll back and read are publish-host-capabilities, admitted through `POST /runs` as the operator. The catalogue the screens draw is that read's output (`GET /runs/{runId}/output`). Each engineering change is its capability's run, admitted the same way, and each area draws its read's output. Opening the screens admits nothing. No sfx-api operation is added.

How sfx-platform builds all of this from where it stands today is [the integration plan](../../docs/api-catalogue-maintenance-integration.md), written for its agent.

## Cost

- **Bytes.** `data/catalogue.json` is 74 KB. `data/circuits` (31 circuits) is 252 KB, a capability's circuit growing with its own document only. The page loads one bundle of both, plus the engine's look and words.
- **The canvas.** The catalogue view's markup is about 0.5 MB: 31 mini blueprints, each drawn once and cached by the engine.
- **Reads and runs.** No read of sfx-api or the estate per view or per action: the design reads files it keeps. In the build:
  - a view reads one run output;
  - publish, activate, roll back and read are one estate run each;
  - none of these grows with the number of capabilities beyond the catalogue's own documents.
- **Engineering.** `data/engineering.json` is 236 KB: the 941 objects (schema, name, type, size, a 16-character digest and when changed), the 345 changes, the 9 references and the 4 commits, with no source. The sources kept are 44 KB (one estate procedure and the identity database's five). Any other source is read when it is opened, one SELECT of one object, about its own size, then held. The OpenTofu files are 5 files read from the repository. In the build an area is one read (its inventory), opening an object in SQL is one more (`read-estate-sql-object`), each F5 is one run of `execute-estate-sql` whatever it holds, and any other change is its preflight or plan run and its apply run. None of this grows with the size of anything else.
- **The estimate.** The bill is 16 lines and 20 prices in `data/scale.json`, about 13 KB. An estimate is computed in the page from the bill and the load model: two configurations priced, each load played on both, no read and no run per choice. In the build it is one run of `estimate-gcp-cost` per change of its choices (the prices are read from the Cloud Billing Catalog and kept by digest), and `read-gcp-cost` for what the billing export says today cost.
- **Google Cloud.** `data/platform.json` is 8 KB and `data/scale.json` 71 KB, neither growing with the number of Pods: a Pod is drawn from its tier's count. In the build the view is one read (`read-gcp-platform`), a tier's change its plan run and its apply run, and the load test one run, its cost one read.
- **Pictures.** 24 named, 395 KB in all, each a file the infographic layer keeps by its digest, loaded once by the browser and cached. Only the pictures a screen draws are loaded, and their number grows with the products and providers named, never with the number of Pods, capabilities or objects.
- **A consumer.** `data/consumers/coding-agent.json` is 37 KB: its needs, how each is made and its fixtures. The use cases and shared needs are read from the designs that keep them. The canvas has a chip for each use case and each need (51 for the coding agent), and the lens reads what the state already holds: no read and no run per view. In the build each need is made by the runs any change takes. A capability or foundation is published and activated with its generation. A SQL batch is one run of `execute-estate-sql`. An authoring is one run of author-capability, and the estate's store is one more. None of this grows with anything but the consumer's own needs.
- **Publishing.** `data/active.json` is 384 KB: the pointer, every generation from 78 with what it changed, and the active index (each capability by its document's digest and size, its route, callers, fixtures by digest and its outline), never a document. `data/runs.json` is 173 KB, `data/staged.json` 240 KB (the six drafts whole, since they are what is sent) and `data/publishing.json` 7 KB. Opening Publishing reads the pointer, the index (33 KB), every outline (241 KB) and the receipts (85 KB); a document is read once, when it is opened, and Read again reads no outline it holds. In the build, Publish, Activate and Roll back are one run each, and a read is no run: Publish sends its changes and only the bodies the store lacks, and Activate delivers each fresh fixture once and reuses the rest. Each grows with the change, never with the catalogue.
- **Checks.** `check.mjs` takes about six minutes, with no browser.

## Files

- `data/`:
  - `catalogue.json` and `circuits/`, from sfx-api;
  - `engineering.json` and `sources/`, from the estate and sfx-api;
  - `platform.json`, from sfx-api, and `scale.json`: Google Cloud's tiers, settings, rules, classes, stages and load model;
  - `kinds.json`: the capability kind, domains, callers, generation states and the new-capability template, and the engineering areas (their object types, new-object shapes, verbs, capabilities and needs);
  - `checks.json`;
  - `surface.json`: every word;
  - `look.json`: every size;
  - `story.json` and `scenes/`;
  - `consumers/`: each consumer of the catalogue, its needs and how each is made;
  - `sej/`: each declared capability's SEJ, kept once, as its source (circuit maintenance's sej-source contract);
  - `flow.json`: the authoring flow, and the actions that write SEJ (`builds`);
  - `publishing.json`, `active.json`, `runs.json` and `staged.json`: publishing's limits, objectives, measurement, reads and exception, and the store, runs and drafts it starts from.
- `contracts/`: a draft contract for each data file. A circuit's contract is the circuit maintenance design's, by `$ref`.
- `js/`:
  - `model.js`: the catalogue, its checks and the publisher's lifecycle;
  - `canvas.js`: the catalogue canvas;
  - `lens.js`: tiles, editors and the change set;
  - `engineering.js`: the engineering areas' model (objects, sources, record, drift, files, plans, credentials, releases, and each change's checks, preflight and apply);
  - `sql.js`: SQL, the way SSMS works it: its state and its one step for every command (Object Explorer, tabs, the layout, executing batch by batch on the page's clock, cancelling, parsing, the grid's selection, copies and saves, the editor's edits, find, IntelliSense, menus and dialogs);
  - `sql-text.js`: the editor's text (lines, batches, how long a batch takes, parsing, edits, matches, the name at the caret);
  - `sql-grid.js`: a result's grid (its selection, its copies as tab-separated text, CSV or JSON, its saves, its column widths, Results to Text);
  - `sql-draw.js`: SQL drawn (the menu bar, the toolbar, Object Explorer, Properties, the splitters and docks, the tabs, the editor, the results, the status bar, the right-click menus and the dialogs);
  - `consumer.js`: a consumer's use cases and needs, whether each can run, its canvas, lens, popups and editors (a foundation, an authoring);
  - `areas.js`: the other areas' canvases, lenses, editors and their share of Changes;
  - `art.js`: a part's picture, wherever it is drawn (the logo, emblem or tile its data names, else its glyph), a row of icons, and choices with their pictures;
  - `gcp.js`: Google Cloud's model (settings, conditions and findings, Pods, a change's plan and apply, the classes and the load test), and `gcp-draw.js`: its canvas, lenses, editors and popups;
  - `bill.js`: the bill for any configuration, a tier's month, and the estimate (today beside the configuration made, scaled down and scaled up), and `estimate-draw.js`: its canvas, lens, popups and commands;
  - `app.js`: state and view;
  - `scene.js` and `player.js`: the scene grammar and player of the circuit maintenance design, and the SEJ on the screen at each beat (`worldAt`) with what the beat did to it (`stripAt`, circuit maintenance's shared strip), drawn under its work;
  - `declare.js` and `declare-draw.js`: authoring a capability a catalogue capability calls, from its source;
  - `publishing.js`: publishing any number of capabilities (staging per person against a basis, the request and its key, publish, the activation plan, activate, roll back, the reads, every run's cost, and the one judge every figure is drawn by), and `publishing-draw.js`: its canvas, lens, board of ties, cost strip, popups and step;
  - `prototype.js` and `review.js`: the pages;
  - `sha256.js`.
- `scripts/`: `read.mjs`, `engineering-read.mjs`, `platform-read.mjs`, `active-read.mjs`, `runs-read.mjs` and `staged-read.mjs` (the publishing scenes' store, runs and drafts), `walk.mjs`, `bundle.mjs`, `serve.mjs`, `check.mjs`, `sej-migrate.mjs` (writes each declare scene's start world and beat edits, and each declaration's source, from this design's own data), `look.mjs`, `hands.mjs` (SQL worked by the browser's own keys, mouse and wheel: F5 and Alt+Break, splitters and column edges dragged, rows dragged over and Shift- and Ctrl-clicked, Ctrl+C, a right-click menu, Ctrl+wheel, F8, full screen and the layout kept over a reload) and `layout.mjs` (lays out `kinds.json` and `surface.json`).
