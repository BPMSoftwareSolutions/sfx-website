# Reviewing the design surface for hardcoding: what to inspect

**For:** the agent reviewing the designs' UI/UX components and content for anything hardcoded or not bound to a contract.
**Output:** a findings report, nothing else. Change no file while reviewing.

## Why this matters

The design surface is what sfx-platform builds from: its agent takes a design's data, contracts, stylesheets and code as the pattern. A literal in a design's code becomes a literal in the product. The owner, 2026-12-16: “Stop hardcoding stuff. We don't want the sfx-platform agent following bad design patterns.” And: “The design surface is the most important surface because the implementation follows its contracts.” And, on a button label that spilled out of its box: “if all styles we're contract-schema-driven, we wouldn't have this issue in the first place because the contract would have to be adhered to.”

The rules this review applies are in [sdlc.md, Who does what](sdlc.md#who-does-what): *The design's code names nothing its data holds*, *Every control does what it says*, *An engineering tool shows its evidence*, *Words stay inside what holds them* and *No frozen panels*; and in [AGENTS.md](../AGENTS.md) rules 3, 6 and 7.

## What "bound to a contract" means

Everything a screen shows or a renderer depends on comes from one of three places:

1. **Data under a contract.** A JSON file with a `$schema` naming a draft contract in the design's `contracts/` folder (or circuit maintenance's), held by the design's check. This covers words, glyphs, measures, layout numbers, panels, rules and the subject of the scenes.
2. **Evidence computed from that data.** A count, a run's value, an SEJ expression or a code line, worked out by the bundle or the view from data. It's never typed.
3. **The shared vocabulary of the engine and the shell.** These are names the shared code defines once for every design (see [What is not a finding](#what-is-not-a-finding)).

Anything else is a finding: a literal in code that names something the data holds, a sentence typed where evidence should stand, a size or offset written as a number in code, a box whose fit no contract declares, or a member of a data file that no contract declares.

## Scope

- **The shared shell:** `designs/circuit-maintenance/styles/circuit.css`, `js/` and `data/` (`look.json`, `surface.json`, `fit.json`).
- **Every design that draws in it.** List them with:

  ```
  grep -l "circuit-maintenance/styles/circuit.css" designs/*/*.html | cut -d/ -f2 | sort -u
  ```

  Add `circuit-maintenance` and `coding-agent`, whose pages draw the same shell.
- **In each design:** `js/`, `scripts/bundle.mjs` and any other script whose output a page draws, `styles/`, `data/` (scenes included), `contracts/`, and the review page (`index.html` and its script).
- **Out of scope:** vendored libraries (`vendor/`), copied source the design reads as data (for example `data/code/`), screenshots, and `docs/integration/` (its own tool already holds it).

Start with `sidefx-foundry` and `circuit-maintenance`, then the rest in the order the grep gives.

## Before you start: run the guards that exist

They are cheap: seconds, no browser. Note what they already hold, and spend your time on what they miss.

```
node designs/sidefx-foundry/scripts/check.mjs        no data id or glyph literal in its code; every button does something; text fit and panels; narration
node designs/<design>/scripts/check.mjs              each design's own check (circuit maintenance's runs every scene; it takes minutes)
node docs/integration/scripts/coverage.mjs --check   the plans written for sfx-platform
```

The text-fit checker, `designs/circuit-maintenance/js/fit.js`, can be run over any design's sheet. Pass that sheet and `circuit.css`, the shared `data/fit.json` plus the design's own boxes, and the variables of its `look.json` panels. Only the foundry and circuit maintenance run it today. For every other design, run it yourself and report what it finds.

**Don't:** run a browser walk, a screenshot crawl or the repository's test suite. This review is static: read files and search them. The owner verifies by using the app.

## What to inspect

Each section says what to look for, how to find it, and what counts. The examples are real lines from the foundry, as of this document. Use them to calibrate.

### 1. Data the code names as a literal

A string literal in code whose value the data holds:

- a subject, repository, method or file;
- a writing or revision id;
- a provider, step, module, proposal, case or outcome id;
- a rule id;
- a Host operation;
- a kernel or language.

This covers a comparison (`=== 'approve'`) and a default (`?? 'java'`) as well as an argument.

- **Find:** collect the ids from the design's data (or its bundle, via `node -e "import('./designs/<d>/scripts/bundle.mjs').then(m => …)"`), then search the code for each, quoted with `'` or `"`.
- **The foundry already guards this** for its own ids in its own code. Check other designs, and check ids the guard doesn't collect, such as a rule id used in a comparison.

### 2. Glyphs named in code

A glyph name (any `id="i-…"` of the app's sprite, `src/views/workbench/icons.js`) written in code where a glyph goes:

- an `icon('…')` or `guide('…', …)` call, or the glyph argument of `lens()` or `tile()`;
- a `glyph:` member, or a ternary in any of those positions.

A glyph is a role in the design's `data/glyphs.json` (contract `glyphs`), so the code names the role. Circuit maintenance's glyph guard (`scripts/glyph-check.mjs`) now holds this in every design's check, over the positions `data/glyph-forms.json` and a design's own forms declare: look for glyphs in positions no form declares (a table of tuples, a lookup object), and for a helper that takes a glyph and is missing from the forms.

### 3. Words the screen shows that no data gives

- **A user-visible literal in code:** any string in a template that reaches the screen, such as a label, a title, a tooltip or a mark. Example: `n: 'S'`, the split tie's mark in the foundry's `js/view.js`.
- **A sentence typed into data where evidence should stand.** It describes what a case, a run, a step or a measure did or means, instead of showing the data that says so. On an inspection surface, a case is its test or the lines of its branch, a step is its SEJ, and a count is computed. Typed descriptions of behavior are findings. The model's share is the exception, but only where it is credited to the model on the screen.
- **A subject's name written inside a word:** `approve()`, a repository, a test class or a rule id, where a placeholder filled from the subject's data should stand. The foundry fills its words from `names` in `scripts/bundle.mjs`.
- **A number typed into words or narration that the data gives:** a count, a line number or a revision. Narration may say a number aloud, but it must be the data's. Report every typed number with the data value it should match.
- **Fallback text:** `?? '—'`, `?? 'Purpose unknown'` and similar, where the data has a word for it.

### 4. Layout and geometry written as numbers in code

Positions, offsets, sizes, counts of items shown, slice lengths and truncation widths in JS. For example, in the foundry's `js/view.js` board:

- text offsets: `x="${c.x + 38}"` and `y="${c.y + 23}"`;
- the chip's name width cut: `c.w - 50`;
- a sample of six files: `.slice(0, 6)`;
- a digest shortened by `.slice(7, 19)`.

Each belongs in the design's `look.json` under its contract, as the board's chip sizes already are. Report each with the `look.json` member it belongs to.

### 5. Styles

- **A fixed size on a box that holds words, not declared in a fit file.** The checker finds these; run it.
- **A region's share written as a number,** where it should be a declared panel sized by its variable: a frozen panel. The checker finds these once a frame is declared. Look also for regions it can't see: a flex or grid child given a fixed basis, a `max-height` capping a panel, a percentage share.
- **A colour written as a hex or `rgb()` value** in a rule that isn't the theme's own variable definitions. Colours are the theme's variables (`var(--ink)`, `var(--blue)`) or the design tokens (`designs/tokens.json`). `circuit.css` alone has about 30 hex literals; list each with the variable it should be.
- **A breakpoint, a z-index or a transition time** repeated across sheets. List them; the owner decides which become tokens.

### 6. Controls and panels

- **A button that changes nothing** when pressed in a state it is drawn in, a close that doesn't close, or a control left on screen after its work is done. The foundry's check presses every button at every beat; for other designs, read each `apply` (or the equivalent dispatch) against the targets the screen draws.
- **A guide icon without a popup,** or with a popup whose text is typed rather than taken from data.
- **A panel, sidebar or pane that can't be resized, hidden and brought back.** Every region sharing space must be a `look.json` panel with its splitter. The scene player counts.
- **A target a scene names that the screen doesn't draw,** or draws with no effect.

### 7. Data without a contract, and contracts that don't bind

- **Every data file** has a `$schema`, and the design's check holds it to that contract.
- **Every member the code reads** is declared by its contract. A contract with `additionalProperties: true`, or none, where the code relies on a shape is a finding.
- **A contract that allows typed prose** where evidence should stand: a free `says` or `about` string on something the screen presents as a fact.
- **A value the code assumes** (a member that must exist, a list that must hold an item) that the contract doesn't require.

### 8. The sidebar, the agent's turns and the popups

On an inspection surface:

- Pressing any circuit component shows the SEJ behind it, with where it's read from.
- An agent's turn is a headline filled from facts, plus the evidence it rests on.
- A measure's popup lists what it counts.

Check every such place for:

- typed prose;
- raw internal ids shown to a person (a writing id like `r2-b3`, instead of its revisions);
- claims with no evidence beside them.

### 9. Scenes

- **Scenes hold no SEJ.** A beat names the writing it lands (`write`), and the writer writes it.
- **An agent's words name only facts the bundle gives** (`{placeholders}`). A typed count or id in `agent.says` is a finding.
- **A narration line names a number or an id** the data holds. Report it with the value it should match.

## What is not a finding

These are the shared vocabulary of the engine and the shell, defined once for every design:

- **Class names and tones:** the shell's class names (`lens`, `tile`, `chip`, `act`, `tb`, `seg-b`, `ag-dock` …) and its tone words (`info`, `green`, `gold`, `red`).
- **Engine names:** SEJ operator names (`if`, `path`, `literal` …) and the circuit engine's part kinds (`operation:`, `variant:`, `given`, `then`, `kernel:` …).
- **Directives and rules:** the writer's directive names (`call`, `alias`, `fail`, `try` …), which are its own vocabulary, read from rules.
- **Targets:** target prefixes a view and its scenes share (`view:`, `part:`, `case:` …), and the camera's control ids, which `look.json` `camera.controls` lists.
- **Language syntax:** JavaScript, CSS and HTML syntax and attribute names; contract `$id` URLs and `$schema` paths.
- **Kept copies:** files a design keeps as copies of something real (copied source, taken listings, vendored code), which it reads as data.

If you're unsure, report it with the reason. A finding the owner dismisses costs less than one missed.

## The report

Write it to `docs/reviews/contract-binding-2026-12-<day>.md`, creating the folder. Structure:

1. **Summary.** For each design, the number of findings in each section above, and the three that matter most.
2. **Findings, one table for each design:**

   | # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
   |---|---|---|---|---|---|

   - *Where it belongs* names the data file and member, or the contract to add or tighten. For example: `look.json board.chip.text.x`, `glyphs.json splitMark`, a placeholder filled from `subject.json`, or a theme variable.
   - *Reaches the screen?* is yes when a person sees it, behavior when it changes what happens, or style.
3. **Guards to add.** For each kind of finding no check catches today, the check that would catch it, and which design's check it belongs in, so the class of mistake can't come back. The foundry's guards (`scripts/check.mjs`) and the fit checker (`designs/circuit-maintenance/js/fit.js`) are the models.

Quote every finding exactly, with its line. Don't fix anything, and don't propose the owner decide what the rules above already settle: where something belongs follows from them.

## Cost

Reading and searching files only. Allow seconds per check you run, and none of the design checks more than once each (circuit maintenance's takes minutes). Report the time the review took and which checks you ran.
