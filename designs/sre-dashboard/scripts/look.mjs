// @ts-check
/**
 * A look at a dashboard as a person sees it: the workspace layer's look (designs/workspace-layer/scripts/look.mjs) with this design as its root. A server
 * of the look's own on a free port, the page opened in Chrome, a screenshot written to the folder named (throwaway images, never the design's), and what
 * the page shows printed beside it. A walk, not a check. Exit 1 when the page throws.
 *
 *   node designs/sre-dashboard/scripts/look.mjs <dashboard-id | review> <out-dir> [--theme dark|light] [--inputs stores=5000&range=d7] [--drag left:-120]
 *                                               [--width <px>] [--height <px>] [--settle <ms>]
 */
process.argv.push('--design', 'sre-dashboard');
await import('../../workspace-layer/scripts/look.mjs');
