# SideFX Foundry · Open, build and run a real repository

Engineering design brief · 17 December 2026 · Proposed extension to [sfx-website at b7925c2](https://github.com/BPMSoftwareSolutions/sfx-website/tree/b7925c236d8a2d617b1b0fb6e4d352f19e974b5b/designs/sidefx-foundry)

## The first engineering session

An engineer opens a GitHub repository in SideFX. They can read the code immediately, change it, build it, run it and see the result. They can stay in that workflow for as long as they need. When they select a behavior and choose **Transform to SEJ**, the same project, inputs and preview carry forward. They can run both implementations, inspect a difference and return to the line that produced it. Conversion never becomes a condition for ordinary development.

The [current integration plan](https://github.com/BPMSoftwareSolutions/sfx-website/blob/b7925c236d8a2d617b1b0fb6e4d352f19e974b5b/docs/foundry-integration.md) covers connect, reconstruct and replace. Decision 16 defines a contract-driven explorer over a repository listing. Add **Work in the repository** between connection and reconstruction. Keep the Spring Boot approval example as the later test of shared responsibilities, transaction boundaries and uncertain outcomes.

## One project and one working copy

1. **Open.** Choose the repository and ref. Resolve the commit. Display the tree and source directly from the read-only provider, or attach an existing local checkout. Name the current state visibly. Browsing a remote snapshot requires no install, build, checkout or code execution.
2. **Start work.** On first edit, build, test, debug, terminal task or run, obtain a real working tree for that commit. Reuse it on later actions. Attach an existing checkout only after reconciling its HEAD and local edits. Show progress and cancellation. Leave the remote view usable after a failed checkout. A branch moving upstream must never silently change the baseline.
3. **Edit.** Use the existing Project IDE and shared explorer. Support tabs, find, go to definition, references, diagnostics, save, undo, diffs, branch selection, changes and a terminal rooted in the workspace. Explorer, agent and editor see the same files. Agent edits appear as reviewable diffs. A refresh preserves unsaved work and never discards an existing checkout.
4. **Build and test.** Read available tasks from the project and its declared toolchain. Show the exact command, folder, environment identity, dependency resolution, output, diagnostics and exit status. Link diagnostics back to the responsible file. A failed build may emit files. Only a successful build for this working revision can supply a new runnable artifact.
5. **Run original.** Launch the actual artifact in its appropriate isolated host. Expose the running process, logs, ports, debugger, stop and restart controls. Show the real UI inside the IDE. For a library, identify the consumer used to run it. A command-line program gets its output stream. A service gets a request editor and response inspector.
6. **Transform a selection.** Start with a function, follow its reachable imports and effects, and preserve unresolved dependencies. Generate revisioned SEJ from source by rule. Keep mappings from source spans to forms, provider contracts and scenario outcomes. Put inferred decisions through review. Make project-wide conversion a broader selection of the same operation.
7. **Run the circuit.** Use the frontend kernel for the page and bound providers for browser effects. Where a backend circuit is selected, show its input, runtime, revision, output and receipt linked to the originating browser event. Keep credentials and execution grants outside the model and source tree. The kernel executes the declared decisions. The model can propose edits and fixtures.
8. **Compare.** Give the original and candidate independent state, equivalent inputs and equivalent initial data. Compare returns, emitted signals, effect order and resulting state. Show the first divergence and both traces. A missing response means unverified. Preserve the original as a selectable run target after conversion.
9. **Change and repeat.** Edit one line and save. Keep earlier results visible as historical evidence, invalidate affected proofs and rebuild. A source diff, SEJ diff and new trace should explain the change. Replacement requires separate authorization against the reviewed revision. Local work, remote commits and deployment have distinct permissions.

## What the design surface must show

Keep the existing explorer on the right, with the established evidence sidebar. The central editor supports **Source**, **Circuit**, **SEJ** and **Preview** for the same selection. Use a bottom panel for Terminal, Problems, Output and Tests. The run target offers **Original**, **Circuit** and **Compare**. A visible branch, short commit, dirty state and execution location tell the engineer what will run. The agent can invoke the same declared operations the engineer invokes.

| Scene | Engineer action | Observable acceptance |
|---|---|---|
| Open and edit | Browse a file, open it, type and save | The first write materializes the correct worktree once. Git shows exactly that diff after reopening. |
| Build fails | Build the unmodified pilot without its parent configuration | Show TS5083, the missing path and the failed task. Four passing tests cannot turn the build green. |
| Repair the environment | Attach the explicit workspace configuration, rebuild and test | Record the configuration digest. The original source stays unchanged. Only the successful build is selected. |
| Run original | Move the rectangle by 48 and 22 | The original library writes translate(48, 22) into the SVG. Changing an offset changes the real rendered result. |
| Inspect a circuit | Press the transform calculation | Reveal line 35, its generated expression, current inputs and the value returned to the write on line 36. |
| Cross the boundary | Switch to the connected target | A real request reaches Node. The returned value becomes the SVG transform. A missing target makes no remote call. |
| Find a defect | Alter a backend response during a test | Highlight the different write and final attributes even though both functions returned true. |
| Lose the backend | Interrupt the request | Show Unverified, clear the current success and preserve the prior verified trace as history. |
| Resume work | Edit and rebuild, then reopen the project | Preserve local changes. Prior evidence remains bound to its own revision. |

The website can demonstrate these states using recorded inputs and outputs under its existing design rules. Label recorded evidence and simulations explicitly. Live acceptance in sfx-platform requires a real checkout, operating-system process, application and kernel run. A scene playback cannot fulfill that acceptance.

## Runtime boundaries

Use the API capability catalog for admitted operations. Keep source discovery, checkout, toolchain preparation, task execution, process management, preview, conversion and verification individually observable. GitHub supplies source. A workspace provider owns the working tree. A process provider owns task lifecycle and exposes bounded output. The browser host renders the preview. Keep repository build scripts isolated from the engineer's cloud credentials and production data. The source installation grant must never become a generic execution grant.

The identity of a run includes repository, pinned commit, working-tree digest, effective configuration, dependency lock, tool versions, build artifact, entry point, fixtures and initial state. Add mapping profile, generated SEJ, provider bindings and kernel digests for a converted run. Store the observed results and effects separately. Reuse previous evidence only when the inputs to that claim still agree.

## First pilot and graduation

[**tiny-svg-editor**](https://github.com/BPMSoftwareSolutions/tiny-svg-editor/tree/fe49bb40c12d551e304fd48560f25be55365f81c) has seven tracked files and two exported functions. The accompanying proof uses a supplied SVG consumer. Its added Node operation demonstrates a real frontend-to-backend boundary. The library itself has no server.

A clean checkout exposed a missing parent TypeScript configuration. Supplying a recorded base config gave a successful build. Four original tests passed. Both browser-only and connected executions matched all 12 pilot examples. Seven connected examples called Node. Injecting a wrong value produced a difference. Dropping the connection produced an unverified run.

The pilot proves a narrow execution path. The local bridge and source-specific adapter are engineering aids. Open product work includes in-IDE checkout and process management, general conversion profiles, authenticated API admission, persistent flight recording and authorized replacement. Next, use an application with an existing backend, then run the Spring Boot approval experiment. Track the number of repositories that build, launch, transform and verify separately.
