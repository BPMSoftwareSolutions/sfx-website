# API catalogue maintenance (design)

**2026-12-07 · a design: it never ships.** These screens keep sfx-api's capability catalogue from sfx-platform. They show what the API serves, every generation of the catalogue and the pointer that names the active one, and each command down to its own scenario circuit. They also show the publisher's lifecycle, exactly as sfx-api declares it:

- A change is staged, then published as a candidate that grants nothing.
- A candidate is activated only once every command compiles and every fixture ends as it expects.
- An earlier catalogue is restored by rolling back to its digest.

Two scenes play the flow on the screens themselves, step by step.

The owner, 2026-12-07: “we also need to design the API capability catalogue maintenance screens as well so that we'll have the ability to manage the catalogue directly from the sfx-platform” (with sfx-api's `docs/stable-evolvable-execution-surface.md` and `docs/all-governed-change.md`). And: “api-capability-catalogue maintenance will have it's own design screens as well, apart from circuit maintenance”.

## Run it

```
node designs/api-catalogue-maintenance/scripts/check.mjs [--api <sfx-api folder>]    every check, in about two seconds, no browser, no network
node designs/api-catalogue-maintenance/scripts/serve.mjs                              http://127.0.0.1:4193/designs/api-catalogue-maintenance/   (Ctrl+C stops it)
node designs/api-catalogue-maintenance/scripts/read.mjs [--api <sfx-api folder>] [--check]   read the catalogue and its circuits again from the sfx-api repository (read only)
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
- **A scene** (`prototype.html?scene=catalogue`, `?scene=retire`) has the player at the bottom:
  - Space plays or pauses, ← and → step, R restarts and C turns captions off.
  - **Your turn** cues each part and waits for your click.
  - `&at=<step>` opens a scene at that step, and `&play=0` opens it paused.

Serving needs no sign-in and calls neither sfx-api nor the estate. Every address is the design's fixture data.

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

## What is sfx-api's, and what is the design's

- **sfx-api's** (read only, by `scripts/read.mjs`, from the sfx-api repository at the commit `data/catalogue.json` names):
  - each command's document, route, callers, contracts and digest, and each command's circuit as its document declares it;
  - the bootstrap the image keeps, and the installed providers;
  - the governed lane and the publisher's refusals, from `features/publish-host-capabilities.feature`;
  - the host and its store;
  - from the staging record (`deploy/gke/README.md`): every generation, run, rollback and the incident.
- **The design's:**
  - the screens;
  - the checks that find a refusal before anything is published (`data/checks.json`, one rule for each refusal the publisher declares, and one that refuses authoring through the estate's own writers);
  - the authoring shape of a new command, and its `store-declaration` contract, which neither sfx-api nor the estate has yet: the backend must add it, as the circuit maintenance design's list of needs says (`designs/circuit-maintenance/data/needs.json`, read by reference; a command that calls a capability on that list is found as a need, never refused);
  - a try, a publication, an activation and a rollback, each simulated by those rules, so nothing is published or served and no run ID is made up.
- **The circuit maintenance design's, by reference:**
  - the drawing, layout, lights, camera, morph and run engine (`designs/circuit-maintenance/js`);
  - its stylesheet;
  - its circuit contract.

  This design imports them and changes nothing there: one drawing and one contract for every circuit.

**In the build**, publish, activate, roll back and read are publish-host-capabilities, admitted through `POST /runs` as the operator. The catalogue the screens draw is that read's output (`GET /runs/{runId}/output`). Opening the screens admits nothing. No sfx-api operation is added.

## Cost

- **Bytes.** `data/catalogue.json` is 74 KB. `data/circuits` (31 circuits) is 252 KB, a command's circuit growing with its own document only. The page loads one bundle of both, plus the engine's look and words.
- **The canvas.** The catalogue view's markup is about 0.5 MB: 31 mini blueprints, each drawn once and cached by the engine.
- **Reads and runs.** No read of sfx-api or the estate per view or per action: the design reads files it keeps. In the build:
  - a view reads one run output;
  - publish, activate, roll back and read are one estate run each;
  - none of these grows with the number of commands beyond the catalogue's own documents.
- **Checks.** `check.mjs` takes about two seconds, with no browser.

## Files

- `data/`:
  - `catalogue.json` and `circuits/`, from sfx-api;
  - `kinds.json`: the command kind, domains, callers, generation states and the new-command template;
  - `checks.json`;
  - `surface.json`: every word;
  - `look.json`: every size;
  - `story.json` and `scenes/`.
- `contracts/`: a draft contract for each data file. A circuit's contract is the circuit maintenance design's, by `$ref`.
- `js/`:
  - `model.js`: the catalogue, its checks and the publisher's lifecycle;
  - `canvas.js`: the catalogue canvas;
  - `lens.js`: tiles, editors and the change set;
  - `app.js`: state and view;
  - `scene.js` and `player.js`: the scene grammar and player of the circuit maintenance design;
  - `prototype.js` and `review.js`: the pages;
  - `sha256.js`.
- `scripts/`: `read.mjs`, `bundle.mjs`, `serve.mjs`, `check.mjs` and `look.mjs`.
