# SRE Dashboard in Learning Studio

Run `node --watch designs/learning-studio/scripts/serve-sre.mjs` and open the review address it prints. The preview uses the Studio’s own page renderers and a sample Workbench session. The dashboard uses simulated telemetry from the settlement workspace.

## Screens

- **Studio catalog.** The Practice section links to the dashboard. The Studio sidebar and command palette offer the same destination.
- **Retail Settlement & Reconciliation.** The case study links to the dashboard from its introduction. The dashboard links back to the case study from its breadcrumb.
- **SRE Dashboard.** The Studio shell holds the existing workspace. The rail can reopen the Studio sidebar. A visible provenance label identifies the signals as simulated. The dashboard keeps both workspace panels, the range and health controls, chart drivers and impact map, report downloads, and the Flat and Spatial Reveal flow. The address carries the situation.

## Review the path

Open the Studio catalog, choose SRE Dashboard under Practice, and change Stores or a topology choice. Watch the affected tiles light and the metrics recalculate. Use Reveal flow in the dashboard header, switch to Spatial, download the Markdown report, then return to the case study. Its dashboard link opens the same workspace.

The preview reads the workspace, its block types, and its figures where they are declared. It adds one navigation declaration and a shell around the rendered workspace. It makes zero estate reads and admits zero runs.
