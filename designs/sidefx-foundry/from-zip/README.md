# SideFX Foundry · tiny-svg-editor

## Run

Open SideFX-Foundry.html directly in a modern browser for the offline comparison. For a connected run, extract the entire archive and run the following command in this folder using Node.js 24.

    node serve.mjs

Open [the local comparison](http://127.0.0.1:4179/). Click **Run all 12**. Select a case, press a step, inspect TypeScript, SEJ or Full trace, then export the evidence. Stop the server with Ctrl+C. The browser-only run and the connected run need no package installation.

For the first example, the original and the circuit each move an SVG rectangle. The circuit reads its current transform, calculates whether a prefix exists, composes a new value, writes it and returns true. In connected mode the expression that composes the value runs in Node. Select a missing target to see the effect calls skipped. A valid response with a wrong result is a difference. A dropped connection is unverified.

## Rebuild from GitHub

From this extracted folder, with Git, Node.js 24, npm and network access, run the following command once in a directory without an existing foundry-checkout folder.

    node rebuild.mjs

It creates a new foundry-checkout directory, checks out the pinned public repository, adds the workspace base configuration and dependency lock, installs dependencies with install scripts disabled, runs the repository's build and tests, regenerates the browser and server declarations, and compares their SHA-256 digests and the original source and build against the included files. It runs the repository's build and test scripts. The rebuilt working copy and proof remain in foundry-checkout/work. No push or deployment occurs. Run the rebuilt proof from foundry-checkout/work/proof with the same server command.

## Evidence and limits

- runtime/ isn't kept in this repository: nothing in sfx-website holds sfx-platform's code (AGENTS.md rule 8). It held esbuild bundles of the two pinned upstream runtimes named below, whose digests pins.json keeps; put them back in runtime/ to run or rebuild the experiment.

- GitHub source [fe49bb4](https://github.com/BPMSoftwareSolutions/tiny-svg-editor/tree/fe49bb40c12d551e304fd48560f25be55365f81c). The unmodified build extends ../../tsconfig.json, absent on a standalone checkout. See receipts/first-build.log. The supplied source/base.json and generated npm lock are additions to the local environment. Test logs and the second clean rebuild are included.
- TypeScript 5.9.3, Node 24.24.0, Chromium 138. The source-specific generator checks the source digest and reads the TypeScript AST. It translates the reviewed two function shapes, with explicit local providers and a small profile for this experiment. Unsupported source revisions stop. It is independent of the product converter. No generated declaration is installed in a SideFX estate.
- The original runs in its own fresh iframe. A separate document hosts the circuit. The browser kernel runs both methods through createKernel and raise. The adapter passes ordered attribute entries and represents an element as a local handle. The test cases cover valid selectors, direct elements, missing elements, existing transforms, empty values and attribute changes. The comparison checks Boolean returns, ordered attribute names reported by MutationObserver and final attribute names and values. It does not qualify arbitrary CSS selectors, browser timing, concurrent edits, browser compatibility or every possible input.
- Browser code uses [sfx-platform d844aaf](https://github.com/BPMSoftwareSolutions/sfx-platform/tree/d844aaff42bb2519e9cafebe1eb471a18eb112cc/live-circuit/circuit/kernel/js). runtime/kernel.mjs is an esbuild bundle of kernel.js and its imports. The connected path uses the [SDA Node transformation runtime 6489f4e](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/tree/6489f4ec302b18cc2b120ab8571f483b835dbf9f/languages/typescript/runtimes/node) and its sej-pure.v2 profile via loadTransformationProgram. Both upstream runtime projects supply Apache 2.0 licenses. See LICENSE. The local HTTP adapter is an added test host. It performs one pure transformation and has no access to a live API catalog, account, estate or backend database. Its receipts are local observations.
- receipts/offline.json and receipts/connected.json contain captured browser exports for the twelve cases. Seven of the connected examples ran the Node expression. The other five cover attribute updates or missing targets. receipts/tests.txt records the two negative controls. pins.json identifies local inputs, not independent signatures. Rebuilding uses the included runtime files.
- SideFX-Foundry-Workspace.md describes proposed product behavior. This package is a runnable parity experiment, separate from the sfx-website design and the installed IDE.
