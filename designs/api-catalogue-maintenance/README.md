# API catalogue maintenance (design)

**2026-12-07 · a design, live in Workbench › Designs as it was published.** These screens keep sfx-api's capability catalogue from sfx-platform. They show what the API serves, every generation of the catalogue and the pointer that names the active one, and each command down to its own scenario circuit. They also show the publisher's lifecycle, exactly as sfx-api declares it:

- A change is staged, then published as a candidate that grants nothing.
- A candidate is activated only once every command compiles and every fixture ends as it expects.
- An earlier catalogue is restored by rolling back to its digest.

Below the catalogue sits every other engineering change the platform takes, so nothing has to be changed outside these screens: the estate's SQL and the identity database's, the OpenTofu for Google Cloud, the credentials, the declarations (in the circuit maintenance workbench, framed here) and sfx-api's releases. Each change has its lifecycle on the screen, and each step names the capability it calls and whether the backend has it.

Four scenes play the flow on the screens themselves, step by step.

The owner, 2026-12-08, on whether these screens change and create stored procedures: “We need to have all engineering change capability built into that maintenance screen, right? Because we don't want to have to go outside of the maintenance screen to make any type of changes.”

The owner, 2026-12-07: “we also need to design the API capability catalogue maintenance screens as well so that we'll have the ability to manage the catalogue directly from the sfx-platform” (with sfx-api's `docs/stable-evolvable-execution-surface.md` and `docs/all-governed-change.md`). And: “api-capability-catalogue maintenance will have it's own design screens as well, apart from circuit maintenance”.

## Run it

```
node designs/api-catalogue-maintenance/scripts/check.mjs [--api <sfx-api folder>]    every check, in about two seconds, no browser, no network
node designs/api-catalogue-maintenance/scripts/serve.mjs                              http://127.0.0.1:4193/designs/api-catalogue-maintenance/   (Ctrl+C stops it)
node designs/api-catalogue-maintenance/scripts/read.mjs [--api <sfx-api folder>] [--check]   read the catalogue and its circuits again from the sfx-api repository (read only)
node designs/api-catalogue-maintenance/scripts/engineering-read.mjs [--api <sfx-api folder>] [--check]   read the engineering areas again: the databases' objects and the record (SELECT only, as your Azure CLI sign-in), the credential references and the releases
node designs/api-catalogue-maintenance/scripts/look.mjs <out-dir> [--only review,screens,beats-<scene>,play-<scene>] [--theme dark|light|both]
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
  - `?open=<command>` opens on a command's circuit, and `?sel=<part>` opens with a part selected.
  - `?view=sql` opens on SQL (`&db=identity` on the identity database). From anywhere, it's the **SQL** button in the top bar.
- **A scene** (`prototype.html?scene=catalogue`, `?scene=retire`, `?scene=sql`, `?scene=engineering`) has the player at the bottom:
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
3. **Commands.** Each of the 28 commands stands under its domain (content, estate, ontology). Its chip shows its method and path, who may call it, its fixtures, the worst finding on it, and its own blueprint.
4. **The host.** sfx-api's revision, the catalogue store and its pointer, the 36 capabilities the image keeps, the governed lane, the installed providers and the evolution proof (6 of 6 held).

Beneath the canvas sits the **lens** for whatever is open: a few big tiles with icons, each with a popup carrying its full value, and the actions under them. An action opens its editor in place:

- **A fixture**: an input and the outcome it ends at. None of the 28 commands has one today, so activation proves only that they compile.
- **Route and callers**: the method and path, and who may call it.
- **A new command**, from one of two shapes:
  - **answering from an estate capability**, the shape the ontology commands have, with estate capabilities suggested as you type;
  - **authoring a declaration in the catalogue**, the shape the catalogue's authoring capabilities have (author-capability, author-provider). It compiles and composes the declaration whole, mints its digests and checks its completeness with the host's own operations, then has the estate store it through its one persistence contract, `store-declaration`, against its expected digest. Nothing in it calls an estate writer. `store-declaration` is not declared yet, so a command that calls it is found as what the backend must add, not refused: it is published and tried as if it were there, and the need beside it says what it calls for.
- **Retire it**: publish and activate a catalogue that does not name the command.

The route and new-command editors show, as you type, the refusal the activation would meet: a route the image keeps, a provider it does not install, a capability the estate does not declare, or authoring through the estate's own writers.

**The catalogue authors, and the estate only stores.** The owner decided this on 2026-12-07 ([the decision](../../docs/authoring-flight-foundation.md#the-api-capability-catalogue-authors-the-estate-only-stores)). A command that calls `apply-declared-change` or an estate writer has the estate alter itself, so it is refused (`authors-through-estate-writers`), whether or not the governed lane names it. `submit-ontology-change-set` carries that finding today, which is true: its one write is a dispatch to `model-declare-provider-role`. A trial of an authored declaration is the publisher's own mechanism, a candidate whose fixtures run while the pointer stays. author-capability's first fixture re-authors an installed capability and expects it unchanged by its digest. A UI/UX contract is published here by its digest as an entry of its own; the store refuses any entry that isn't a host capability today, and the build adds the entry kind.

**Open its circuit** draws the command's circuit with the circuit maintenance design's own engine. **Try it** runs it by the circuit's rules. The dot travels the drawing's own wires, out to the capability it calls and back, and each part stays lit.

**The change set** holds every staged edit with what it was before. It names each refusal and the command it is on, and Publish waits while one stands. Publishing makes generation N+1, named by the SHA-256 of what it holds; the pointer does not move. **Activate it** verifies the candidate whole:

- every command compiles;
- every fixture runs to its expected outcome;
- the pointer still names what the candidate follows.

Only then does the pointer move. Otherwise it is refused with the publisher's own code. **Roll back** activates an earlier generation by its digest.

## SQL, the way SSMS works it

The owner, 2026-12-08, on the first version of these screens, where a procedure's source was five clicks deep (the catalogue, Engineering, Estate SQL, the object's dot among 936, its lens, then Change its source): “When I go to SSMS, everything is simple. Why do I have to make a lot of clicks just to get to a fucking editor for SQL?” And: “Get all these fucking clicks out of the experience. I need full control for SQL, just like SSMS.” So SQL is not an area one level below the catalogue. It is its own view, one click from anywhere (the **SQL** button in the top bar, the SQL tab of the view bar, either SQL chip on the catalogue's Engineering row, or `?view=sql`), laid out as SSMS is:

- **Object Explorer** on the left: each database (the estate's `sidefx` and `sfx-identity-database`), its folders by kind as SSMS names them (Tables, Views, Stored Procedures, Table-valued Functions, Scalar-valued Functions, Triggers) with their counts, and every object under them. A folder small enough to read at a glance opens on its own. Typing in the filter narrows the whole tree to the names that hold it; Enter opens the first. An object changed outside the record carries a warning, and one changed here a check. Hover any object for what it is in full. The **+** on a folder starts a new object of its kind from its shape (`kinds.json` `areas.newSql`).
- **One click opens an object** in a tab, its whole source scripted to change (a plain `CREATE` becomes `CREATE OR ALTER`, as SSMS's Modify scripts it); a table opens as its top 1000 rows. Tabs stay open side by side; a dot marks one changed since it was opened or run. **New query** (Alt+N; a browser keeps Ctrl+N) opens a blank one on the database picked in the toolbar.
- **The editor** is the source itself, with line numbers and T-SQL lit (keywords, strings, comments, numbers, variables, names in brackets, `kinds.json` `sql.keywords`). Tab indents. Find and Replace all sit in the toolbar.
- **F5** (or Ctrl+E, Alt+X, or Execute) runs the tab, or only what is selected, batch by batch between `GO` lines, as SSMS does. Any statement runs: `CREATE`, `ALTER` or `CREATE OR ALTER` of a procedure, function, view or trigger; `CREATE TABLE`, `ALTER TABLE … ADD`, `DROP`; a grant; several statements in one batch; anything else. There is nothing to stage and no preflight to press. Each object a batch changes is installed, read back by its digest and kept in the record. SQL Server's own errors answer what it would refuse (an object that already exists, an object that doesn't).
- **Under the editor**, as in SSMS: **Results** (a SELECT of `sys.objects`, `sys.procedures`, `sys.views`, `sys.tables`, `sys.triggers` or `INFORMATION_SCHEMA.ROUTINES` answers from what the design holds, with `TOP` and a name `LIKE`), **Messages** (what each batch did, with its digest and run) and **History** (the record's changes of the open object, newest first, each with its digests before and after; one made here opens as it was, and F5 puts it back).
- **A line of guides** over the editor says what the object is: its kind and size, its digest, what it uses and what uses it, the capability steps that run it (a link to that circuit in the workbench), when the record last changed it, and, for one changed outside the record, its installed and recorded digests with **Record what's installed** beside them.

What the backend can't run yet is drawn on its message as a need, never refused: `execute-estate-sql` runs it all. Today's `apply-estate-sql-change` takes one object's whole source and refuses a grant, a login or a user, a server change, a second batch, more than one statement; each of those runs here with that need on its message. The scene `?scene=sql` plays it: a procedure opened from the filter and changed with F5, put back from its history, a new procedure with a grant after `GO`, and a function changed outside the record recorded as installed.

## Engineering, below the catalogue

The catalogue's canvas has a fifth row, **Engineering**: one chip for each area, with its counts and what is staged in it. Its two SQL chips open SQL on their database. Every other area opens on its own canvas, its lens beneath, and every change made there goes through the same steps: written whole, a plan or check that keeps nothing, staged in Changes with its gate, then applied and read back by its digest. Changes holds engineering changes beside the catalogue's, and each is applied on its own, never published with a catalogue.

- **Infrastructure**: the OpenTofu files in `infra/gcp-integration`, read where the repository keeps them, each with the blocks it declares. A file is edited whole, planned (every resource it would create, change or destroy, with the settings that change), then applied from that plan only.
- **Credentials**: the 9 references the records and circuits name. A new value goes into a field that never shows it; storing answers the next version. No value is read, shown or kept anywhere.
- **Declarations**: the circuit maintenance workbench, framed on this page, where every one of the 862 capabilities is maintained on its scenario circuit. The catalogue authors each declaration whole and the estate stores it as given.
- **Releases**: the revision the cluster serves and the commits since its image was built. Releasing a commit builds the image, proves its kernels and serves it as the next revision; the revision before can be served again.

Each step of a change names the capability it calls, with one of three marks: **served today**, **approved, not built**, or **the backend must add**. A step the backend can't take yet is drawn and played as if it could, with the need beside it. The design records these needs for the backend:

- `execute-estate-sql` (to be added): runs T-SQL as the operator the way SSMS runs it, each batch between `GO` lines in its own transaction, any statement; reads back every object a batch changes by its digest, answers rows and messages, and keeps every change in the record. Until it is built, `apply-estate-sql-change` (approved 2026-12-06, not built) only revises an object that exists: it must also create one, retire one, change a table's columns, and take the database it changes so the identity database's objects change the same way.
- To be added to the catalogue: `read-estate-sql-inventory`, `read-estate-sql-object`, `read-engineering-change-record`, `read-retained-sql-source`, `record-estate-sql-object`, `plan-infrastructure`, `apply-infrastructure-plan`, `read-infrastructure-state`, `list-credential-references`, `author-capability`, `store-declaration`, `build-api-image` and `roll-out-api-revision`.
- Served today: `store-credential` and `accept-hosted-execution-profile` (sfx-api's host), and `read-credential-non-disclosure` and `summarize-release-checks` (the estate).

What each capability does is in `data/kinds.json` (`areas.capabilities`), and a step's popup says it in full.

## What is sfx-api's, and what is the design's

- **sfx-api's** (read only, by `scripts/read.mjs`, from the sfx-api repository at the commit `data/catalogue.json` names):
  - each command's document, route, callers, contracts and digest, and each command's circuit as its document declares it;
  - the bootstrap the image keeps, and the installed providers;
  - the governed lane and the publisher's refusals, from `features/publish-host-capabilities.feature`;
  - the host and its store;
  - from the staging record (`deploy/gke/README.md`): every generation, run, rollback and the incident;
  - the identity database's objects (its `declarations/*.identity.sql`), and the commits since the image the cluster serves.
- **The estate's** (read only, by `scripts/engineering-read.mjs`, SELECT only): every object of the estate database with its type, size and digest, the record of SQL changes, and a summary of the declarations; and the few sources the scenes open (`data/sources`, each with its digest).
- **The repository's**: the OpenTofu files (read where they are kept, each time the bundle is made) and the credential references the documents, scripts and circuits name (by name only).
- **The design's:**
  - the screens;
  - the checks that find a refusal before anything is published (`data/checks.json`, one rule for each refusal the publisher declares, and one that refuses authoring through the estate's own writers);
  - the authoring shape of a new command, and its `store-declaration` contract, which neither sfx-api nor the estate has yet: the backend must add it, as the circuit maintenance design's list of needs says (`designs/circuit-maintenance/data/needs.json`, read by reference; a command that calls a capability on that list is found as a need, never refused);
  - a try, a publication, an activation and a rollback, each simulated by those rules, so nothing is published or served and no run ID is made up;
  - every engineering change, its preflight or plan, its apply and read-back, a stored credential and a release, simulated the same way: a design run ID is the digest of what ran, and nothing is changed anywhere.
- **The circuit maintenance design's, by reference:**
  - the drawing, layout, lights, camera, morph and run engine (`designs/circuit-maintenance/js`);
  - its stylesheet;
  - its circuit contract.

  This design imports them and changes nothing there: one drawing and one contract for every circuit.

**In the build**, publish, activate, roll back and read are publish-host-capabilities, admitted through `POST /runs` as the operator. The catalogue the screens draw is that read's output (`GET /runs/{runId}/output`). Each engineering change is its capability's run, admitted the same way, and each area draws its read's output. Opening the screens admits nothing. No sfx-api operation is added.

## Cost

- **Bytes.** `data/catalogue.json` is 74 KB. `data/circuits` (31 circuits) is 252 KB, a command's circuit growing with its own document only. The page loads one bundle of both, plus the engine's look and words.
- **The canvas.** The catalogue view's markup is about 0.5 MB: 31 mini blueprints, each drawn once and cached by the engine.
- **Reads and runs.** No read of sfx-api or the estate per view or per action: the design reads files it keeps. In the build:
  - a view reads one run output;
  - publish, activate, roll back and read are one estate run each;
  - none of these grows with the number of commands beyond the catalogue's own documents.
- **Engineering.** `data/engineering.json` is 236 KB: the 941 objects (schema, name, type, size, a 16-character digest and when changed), the 345 changes, the 9 references and the 4 commits, with no source. The sources kept are 44 KB (one estate procedure and the identity database's five). Any other source is read when it is opened, one SELECT of one object, about its own size, then held. The OpenTofu files are 5 files read from the repository. In the build an area is one read (its inventory), opening an object in SQL is one more (`read-estate-sql-object`), each F5 is one run of `execute-estate-sql` whatever it holds, and any other change is its preflight or plan run and its apply run. None of this grows with the size of anything else.
- **Checks.** `check.mjs` takes about two seconds, with no browser.

## Files

- `data/`:
  - `catalogue.json` and `circuits/`, from sfx-api;
  - `engineering.json` and `sources/`, from the estate and sfx-api;
  - `kinds.json`: the command kind, domains, callers, generation states and the new-command template, and the engineering areas (their object types, new-object shapes, verbs, capabilities and needs);
  - `checks.json`;
  - `surface.json`: every word;
  - `look.json`: every size;
  - `story.json` and `scenes/`.
- `contracts/`: a draft contract for each data file. A circuit's contract is the circuit maintenance design's, by `$ref`.
- `js/`:
  - `model.js`: the catalogue, its checks and the publisher's lifecycle;
  - `canvas.js`: the catalogue canvas;
  - `lens.js`: tiles, editors and the change set;
  - `engineering.js`: the engineering areas' model (objects, sources, record, drift, files, plans, credentials, releases, and each change's checks, preflight and apply);
  - `sql.js`: SQL, the way SSMS works it: Object Explorer, the tabs, the editor and its highlighting, executing batch by batch, Results, Messages and History;
  - `areas.js`: the other areas' canvases, lenses, editors and their share of Changes;
  - `app.js`: state and view;
  - `scene.js` and `player.js`: the scene grammar and player of the circuit maintenance design;
  - `prototype.js` and `review.js`: the pages;
  - `sha256.js`.
- `scripts/`: `read.mjs`, `engineering-read.mjs`, `bundle.mjs`, `serve.mjs`, `check.mjs`, `look.mjs` and `layout.mjs` (lays out `kinds.json` and `surface.json`).
