// @ts-check
/**
 * The workbench's machinery and programs in the crawls (docs/gcp-integration-plan.md M1, M2, R1-R3): the network's
 * Providers and Service levels tabs, a project's program board and its After the MVP tab. This is agent C's hook
 * file, wired into both crawls by the foundation so no agent edits them:
 *
 *   renderWorkbenchProgramPages  every page state, through the real app, for G2 and the rendered-classes contract
 *                                (real-app.js)
 *   observeWorkbenchProgram      for the contract crawl (observe.js): the page contexts, the posts, the queries and
 *                                every stored document these pages read
 *
 * FOUNDATION: empty until agent C fills it. The views' fixture renderings live beside the journey's in
 * workbench-views.js, or in a module of agent C's own called from here.
 */

/**
 * @param {{
 *   t: import('node:test').TestContext,
 *   grab: (app: any, label: string, req: import('./server-harness.js').RequestOptions) => Promise<any>,
 *   bootReal: (t: import('node:test').TestContext, opts?: any) => Promise<any>,
 * }} ctx
 */
export async function renderWorkbenchProgramPages({ t, grab, bootReal }) {
  void t, grab, bootReal;
}

/**
 * @param {{t: import('node:test').TestContext, add: (file: string, label: string, value: unknown) => void}} ctx
 */
export async function observeWorkbenchProgram({ t, add }) {
  void t, add;
}
