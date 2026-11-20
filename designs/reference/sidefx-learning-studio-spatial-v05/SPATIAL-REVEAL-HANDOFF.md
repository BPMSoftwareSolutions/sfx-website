# Learning Studio: spatial reveal handoff

**Date:** 2026-11-19 · **Delivery:** an interactive extension of the supplied Learning Studio design prototype.

The reveal now gives the same learning subject two presentations: a 2D diagram and an interactive 3D model. A learner can follow a transaction, select a component, inspect its source, change the view, and continue at the same step. Spatial presentation adds useful ways to examine responsibility boundaries, deployment placement, shared dependencies, and change impact. Source attribution and the learning sequence remain attached to the subject throughout.

Open `workbench.html#compare`, or start directly in 3D at `workbench.html?mode=3d&scene=spring-approval#compare`. The existing lesson, path, assessment, incident, modernization, and review screens remain part of the package.

## 1. Source lineage

This extension combines the **v0.3 code-revelation package's interactive UI** with the **v0.4 enterprise package's curriculum and lab material**. The v0.3 archive contains the earlier v0.2 screen implementation plus its code-revelation contract; its version labels therefore differ across inherited files. The v0.4 archive supplies enterprise teaching content and an integration proposal, rather than a replacement application shell.

| Material | How this delivery uses it |
| --- | --- |
| `workbench.html`, `studio.js`, `studio.css`, `principal.js` | Existing Learning Studio screens, Spring excerpt, term inspection, six-stage flow, and principal-learning context. |
| `CODE-REVELATION-CONTRACT.md` | Claim ↔ source ↔ mechanism ↔ consequence inspection, explicit provenance, and the distinction between a hypothetical comparison and a recorded trace. |
| v0.4 `labs/02-spanner-memorystore-reconciliation.md` | Settlement authority, guarded claim, uncertain remote outcome, derived cache state, and reconciliation. |
| v0.4 `labs/03-gke-helm-release-recovery.md` | Readiness, service routing, shared dependencies, release recovery, and customer-journey evidence. |
| v0.4 `INTEGRATION-HANDOFF.md` and local `INTEGRATION.md` | Existing repository ownership and the route for porting this prototype into `sfx-website`. |

The Spring teaching source is attributed to `BPMSoftwareSolutions/sfx-springboot`, commit `607713693aaf1c1b07edf671294db7158c9dafbd`, `WorkbenchService.java`. The new scene reuses **abridged excerpts already embedded in the supplied UI**. It does not represent a fresh checkout or byte-for-byte verification of that repository. Enterprise lab excerpts and additions are labeled **Teaching example**; the patching scenario and its declarations are labeled **Scenario model**. The Spring disposition explanation also uses a scenario model because the supplied Java excerpt stops at remote admission.

## 2. One subject, one learning state

`spatial-scenes.js` declares four scenes through `window.SFXSpatialScenes`. Each scene contains stable node and edge IDs, layers, positions, six learning steps, active-node/edge references, and source explanations. Both renderers consume this declaration. Labels, geometry, and coordinates can change without changing the selected component's identity.

The controller in `spatial-reveal.js` owns:

```js
{
  scenarioId, selectedId, step, playing, speed,
  renderMode, lens, explode, compare
}
```

`renderMode` is `2d` or `3d`. `lens` is independently `circuit` or `infrastructure`: the first arranges responsibilities by teaching layer; the second exposes declared infrastructure relationships. The 3D infrastructure view uses the physical coordinates; its 2D counterpart uses a spaced layout to keep component cards distinct. A spatial arrangement does not establish execution order. The authored steps and edges carry that meaning.

Changing render mode preserves selection, step, and playback state. Selecting a component updates the common inspector; stepping normally follows that step's source component. Scene changes pause playback and remember each scene's selection and step. Camera orbit, pan, zoom, reset, and focus affect the presentation. The explode control separates layers to reveal relationships. A shared component list gives selection another accessible entry point.

The prototype exposes `window.SFXReveal` for controlled inspection and emits `sfx:reveal-state` with current state, active nodes, and the selected source file. Existing term selection also connects to the Spring scene. The original two-lane Spring comparison remains available through the comparison control.

For production, preserve the deeper identity chain already described by the SDA sources: `scenarioId`, `eventId`, `actionId`, `routeId`, projection references, `cellId`, mechanic and provider references, and their parent relationships. `17-reveal.semantic-model.json`, `15-reveal-2-.feature`, and `20-target-experience.md` describe that semantic structure. The preview's compact scene IDs should map to those identities through a presentation projection; they should not become a second source of scenario authority. Immutable source revision or digest and source span belong on the same binding.

## 3. Four worked scenes

| Scene | What learners can investigate | Origin |
| --- | --- | --- |
| **Spring approval** | External invocation, method security, outer transaction policy, explicit local claim, remote admission, and retained disposition. Eight components expose the relation between annotations, `TransactionTemplate`, persistence, and the Host boundary. | Existing six-stage flow and abridged pinned UI source; hypothetical self-call comparison. |
| **Settlement reconciliation** | A guarded claim must commit before sending to the partner. A lost response leaves an uncertain outcome; Spanner, the derived cache, partner evidence, and reconciliation have distinct roles. | v0.4 lab plus transparently authored teaching fragments. |
| **GKE release recovery** | Traffic traverses the gateway, Service, readiness-qualified pods, network policy, and a shared dependency. A recovery candidate still needs customer-journey evidence. | v0.4 lab and illustrative configuration. |
| **Enterprise patching** | A proposed wave affects two hosts, a shared store, and the commerce experience. Learners inspect dependency exposure, provider action, evidence, and the next-wave decision. | Authored synthetic scenario; illustrative topology and continuity reasoning. |

These scenes are learning models. Playback animates their declared sequence; it does not report cloud operations or produce execution receipts. This leaves a clear extension point for attaching actual observations later without changing what the current teaching material means.

## 4. Real geometry and the SolidCraft connection

`spatial-renderer.js` implements native WebGL rendering with built-in component meshes, directed connections, selection emphasis, playback motion, and camera controls. When WebGL cannot initialize, its Canvas software renderer projects, shades, and depth-sorts the same triangle geometry, preserving interactive 3D. It also includes an actual binary glTF 2.0 (**GLB**) loader. Select a component and load a local GLB to replace that component's built-in geometry while retaining its ID, source explanation, and step membership.

The current path is therefore concrete: **modeling tool → exported GLB → selected semantic component → interactive reveal**. SolidCraft could supply an exported asset through this path. This package does not yet call a live SolidCraft MCP server or translate architecture declarations into CAD operations.

The UI accepts files smaller than 25 MB. The loader supports embedded geometry, triangle meshes, indices, node transforms, and base-color factors; it normalizes model size for the scene. It accepts up to 25,000 triangles in the software renderer and 180,000 in WebGL. It does not apply texture images, skeletal animation, or compressed mesh extensions. Unsupported content receives a clear import result. Imported geometry remains in the current browser session. The **Use built-in model** control restores the selected component's default geometry. Scene export downloads the declaration and current learning state as JSON; it does not embed the GLB bytes.

The production asset binding should associate a semantic component ID with an immutable asset reference and digest, units, orientation, bounds, and origin. That makes a detailed server, cabinet, equipment model, or domain-specific object an interchangeable presentation of the same component.

## 5. Port through the existing application

The supplied handoffs identify these integration locations. Confirm them against the current repository revision before implementation; the inherited design baseline references `sfx-website` commit `2f3fac0cbdddc9d8951db5dd47778e23d1cdcc05`.

| Existing location | Integration responsibility |
| --- | --- |
| `src/content/workbench-learning-catalog.json` and `workbench-learning.json` | Admit scene references and learning content into the existing catalog/content model. |
| `src/views/workbench/learning.js` | Shared reveal controller, inspector, and 2D/3D presentations. |
| `src/views/workbench/learning-nav.js` and `src/lib/workbench-paths.js` | Existing Learning Studio navigation and route identity. |
| `src/server/workbench/learning-admin.js` | Authorized read-only delivery of applicable content and source material. |
| `contracts/content/workbench-learning-catalog.schema.json` and `contracts/workbench/learning-view.schema.json` | Typed content, semantic references, and renderable projections. |
| `contracts/observed/learning-studio.schema.json` | Observable acceptance evidence for the new interactions. |
| Existing shell, icons, `public/css/workbench-learning.css`, `public/css/workbench.css`, and `designs/tokens.json` | Product styling, responsive behavior, accessibility, and shared components. |

Keep the production catalog authoritative and reuse the existing shell. `spatial-scenes.js` is a reviewable presentation dataset for this prototype, not a parallel curriculum database.

## 6. Next implementation decisions

First, bind a real lesson's semantic IDs and pinned source spans to the two renderers. Next, admit the scene/asset schema and reuse the application inspector. Then add versioned model delivery and appropriate loading, size, and device budgets. The strongest subsequent feature is evidence-aware playback: a recorded run selects the same components and source spans as the teaching sequence while clearly identifying its own receipt and time.

Follow the repository's existing local proof and release process when porting the design. A recorded execution adapter and production model delivery remain integration work.

## 7. Verification completed

The checks below were performed against this extension on 2026-11-19.

| Check | Observed result |
| --- | --- |
| `node scripts/verify-spatial-reveal.mjs` | Pass: four scenes, 35 components, 41 connections, and 24 ordered steps; consistent IDs, layers, source provenance, coordinates, and playback references. |
| `node scripts/verify-design.mjs` | Pass: all nine existing screens and the 36 Spring lesson mappings remain present. |
| JavaScript syntax | All new scene, controller, and renderer scripts pass `node --check`. |
| 2D → 3D → 2D continuity | Browser retained TransactionTemplate selection, step 4, and the same source excerpt. |
| Switching dimension while playing | Browser retained the playing state in both modes; pause remained available. |
| Scenario switching | All four scenes rendered and revealed their own source/provenance. |
| Existing lesson bridge | Selecting `PROPAGATION_REQUIRES_NEW` in the original lesson selected TransactionTemplate in Flow Revelation. |
| Original comparison | Both original Spring comparison lanes remained available. |
| GLB file chooser/import | A real binary glTF fixture loaded onto Durable claim, retained its source identity, and was restored with Use built-in model. |
| Source spans | Abridged Java excerpts preserve explicit original anchors, including 92, 93, 96 and the unnumbered continuation after 54. |
| Responsive layout | Browser renders at 800 px and 390 px; workspaces fill their available width without page-level horizontal overflow. |

The browser checks exercised the software 3D path because the preview browser did not expose WebGL. Device-level GPU validation remains part of the production port. These results validate the presentation and its teaching state; they do not establish execution of Spring, GKE, settlement, or patch operations.
