# Lab 04 — complete OpenArt scenes

This update replaces the mixed photographic-wall / modeled-foreground treatment with complete photographic interiors for the customer and support scenes in `designs/scene-layer/`. It is the next design revision for `BPMSoftwareSolutions/sfx-website`, before integration into the live Learning Studio.

## What changed

- **Customer:** a warm, furnished shop with Avery, Jules, and their laptops in the same OpenArt image. The displays show the exact lookup states. Avery’s support call changes her pose through a timed dissolve.
- **Support:** a cool operations room with Ren, Devon, Imani, furniture, equipment, and lighting in one consistent image. Small hand-pose regions animate while authored telemetry scrolls on both laptop displays. Camera shots move closer to the evidence.
- **End-to-end verification:** the investigation returns to Avery’s shop to show the result in her browser before Ren closes the case.
- **Shared foundation:** perspective image and text faces, timed artwork frames, normalized crops, face-only rendering, and optional flow-marker suppression are declared in the shared contracts and implemented once in the runtime. Both lab scenes remain JSON data, with reusable object definitions.
- **Retained interaction:** choices, narration text, simulated timings, readouts, inspection cards, and semantic links remain. Device labels provide keyboard access.

The four new images were generated in OpenArt with Nano Banana 2 and retained as 1376 × 768 PNGs. Their combined size is 5,812,445 bytes. The earlier two wall images remain available in the catalog but are not used by these revised scenes.

This is photographic **2.5D**, using still images, small pose sequences, dissolves, camera framing, and changing screen overlays. It is not full-motion character video or a reconstructed 3D room. Generated imagery supplies the setting; exact evidence remains authored data.

## Apply over the previous OpenArt package

Use this route for the version shown in the feedback screenshots. Extract the archive, then run these commands from your `sfx-website` repository root, substituting the extracted folder’s actual path:

```powershell
git apply --check "C:\path\to\lab04-design-update\lab04-immersive-update.patch"
git apply "C:\path\to\lab04-design-update\lab04-immersive-update.patch"
node --watch designs/scene-layer/scripts/serve.mjs
```

The incremental patch includes the four new binary images. It was applied to the exact source from the previous `lab04-design-update.zip`; all 24 delivered source files matched afterward. If `--check` reports a conflict, reconcile that local change before applying the update.

Open this fixture-data design preview:

http://127.0.0.1:4180/designs/scene-layer/collections/jvm-slo-incident-diagnosis

Reload the collection and scene pages if your design server was already running. Ctrl+C stops the server.

## Apply to the original source

For a checkout without either earlier Lab 04 package, the cumulative text patch targets commit `af745596455746271b8329f3a3bb9b93d7184922`. Copy the six retained artwork files after the text patch applies:

```powershell
git apply --check "C:\path\to\lab04-design-update\lab04-complete-source.patch"
git apply "C:\path\to\lab04-design-update\lab04-complete-source.patch"
Copy-Item "C:\path\to\lab04-design-update\source\designs\scene-layer\data\artwork\*.png" "designs\scene-layer\data\artwork\"
node --watch designs/scene-layer/scripts/serve.mjs
```

This route was also applied in an isolated copy and reproduced all 24 delivered source files. `source/` is the complete set of changed or added files, not a standalone website checkout. `source-manifest.json` records each file’s size and SHA-256 digest.

## What was verified

- All five available scenes passed their direct contract, reference, timeline, rig, and spatial checks. The customer scene resolved 118 references; support resolved 465.
- Both customer choices and all three investigation branches were evaluated against their authored evidence.
- The actual design server returned HTTP 200 for the collection, both scene pages, and all four newly used PNGs. Served image digests matched the retained originals.
- The shared JavaScript passed syntax checks.
- The actual Canvas renderer composed the generated page data through the shared spatial engine and timeline. Playback frames were inspected for the customer wait, call, SRE investigation, customer result, and case closure.
- Both patch routes applied cleanly and reproduced the source files byte for byte.

`previews/` contains four of those composed Canvas frames. These are runtime output, not separately assembled mockups. The software capture omits the surrounding HTML controls, captions, labels, and readout panel. It reports those states separately during rendering.

The complete `check.mjs` command could not run in this partial source snapshot because its markup helper imports the unavailable `src/content/site.js`. A browser WebGL/interaction walk and audio playback were not verified here; the executor could not launch its browser. The targeted data, server, renderer, and patch checks above did run. Speech clips use the existing voice-generation workflow; this package does not include newly synthesized narration.

The update has been prepared in the design source and packaged for your local review. It has not been applied to your separate checkout, pushed, deployed, or integrated into the live Learning Studio.
