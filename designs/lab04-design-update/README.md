# Lab 04 — Customer experience and active SRE investigation

Design-source update for BPMSoftwareSolutions/sfx-website, prepared against commit `af745596455746271b8329f3a3bb9b93d7184922`.

## What changed

The customer scene is a warm retail shop at closing time. Avery waits at a checkout, sees a colleague receive a separate result, leaves the portal, and calls Ren. The technical investigation is in the second scene.

The support scene is a cool reliability operations room. Devon and Imani actively type at laptops, read correlated R-104 telemetry, point to evidence, observe a bounded replay and follow verification through the customer-visible settlement record. Screen rows scroll upward as new readings arrive. Movement, camera shots, screen text and timing are declared data.

The collection retains its source reference, learner decisions and simulated incident measurements. The shared runtime and contracts are unchanged.

## Apply to your checkout

The `source/` folder contains the six complete revised files. The patch checks surrounding source and refuses conflicting edits, so prefer it to overwriting files.

Extract this archive. From your `sfx-website` repository root, substitute the actual extracted patch path:

```powershell
git apply --check C:\path\to\lab04-design-update\lab04-customer-sre-design.patch
git apply C:\path\to\lab04-design-update\lab04-customer-sre-design.patch
node --watch designs/scene-layer/scripts/serve.mjs
```

Both patch commands were verified against the recorded baseline and the resulting files matched the delivered source bytes. If your checkout has changed, resolve any reported patch conflict rather than overwriting unrelated work.

Open:

http://127.0.0.1:4180/designs/scene-layer/collections/jvm-slo-incident-diagnosis

This is the design preview with simulated incident data. It is not the production application or a live estate run. If the design server is already running, reload the collection and scene pages after applying the patch.

## Review the scenes

1. **The customer’s wait:** compare the retail setting with the operations room. Play the two lookup attempts, Avery’s departure and the support call. Avery’s task is still unresolved when the correlated case is handed to the SREs.
2. **Where the time went:** watch both SREs typing. In the evidence-gathering chapter, laptop rows advance as they read the same request window. Follow the GC, pool and partner alternatives; then watch the bounded replay and verified customer outcome before case closure.

Speech clips are derived locally by the existing `voice.mjs` workflow and are not source files. Updated dialogue needs regenerated clips to be heard; captions remain available. Use your existing FilmCraft installation to generate narration.

## Verification and limits

Both revised scenes passed the existing contract, reference, timeline, rig and spatial checks through `problems(loadLayer(), sceneId)`: customer 142 references, support 442 references, no findings. The catalog loader also reported no findings. `verification.json` records the source digests and result scope.

The revised rendering has not been visually verified. The connected browser was serving the original files on the user’s computer, while container Chromium could not create its required Unix sockets. Review the rendering after applying the source; no visual approval is claimed.

The changes are prepared source, not pushed, merged, deployed or integrated into the live Learning Studio.
