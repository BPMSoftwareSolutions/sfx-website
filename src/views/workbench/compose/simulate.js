// @ts-check
/**
 * The simulate, review and assembly pages' bodies (docs/capability-composer-plan.md 3.6, RP1, RP2, PM; screens 16 to
 * 20, 27 to 31; designs/capability-composer core.js CC.simBanner, screens/simulate.js, screens/promote.js): the three
 * simulations side by side, each with its own control, banner and evidence basis on every frame (CC7); the walkthrough
 * (not published), the fixture test (not declared) and the evidence replay of one of the viewer's finished turns over
 * the canvas; review before admission; an admitted assembly (not published).
 * Scaffold of the foundation: the simulate track draws them from ctx.data.simulate, .review and .assembly
 * (contracts/workbench/compose/simulate).
 */
import { absence, cc } from './frame.js';

/** @param {any} d ctx.data */
export const simulateBody = (d) => (void d, absence({ title: cc.frame.modes.simulate }));
/** @param {any} d ctx.data */
export const reviewBody = (d) => (void d, absence({ title: cc.frame.modes.review }));
/** @param {any} d ctx.data */
export const assemblyBody = (d) => (void d, absence({ title: cc.frame.surface }));
/** The compositions page's second list: the admitted assemblies. @param {any} assemblies ctx.data.assemblies */
export const assembliesList = (assemblies) => (void assemblies, '');
