// @ts-check
/**
 * Read-only source for generated enums: the authoring standard's stages and part labels as the studio declares them
 * (src/content/workbench-learning.json, standard). Feeds contracts/generated/learning-stages.json and learning-part-labels.json, so a
 * module (content/workbench-learning-module) names only stages and labels the studio declares, and the sequence is data, never a code
 * or contract change (designs/learning-studio/AUTHORING.md §2; the owner, 2026-11-20: “stable invariants enable variability for
 * things that need to change often”).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const COPY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'src', 'content', 'workbench-learning.json');
const standard = JSON.parse(fs.readFileSync(COPY, 'utf8')).standard;

/** The stages a scenario lesson is taught in, in the studio's order. */
export const stageIds = standard.sequence.map((/** @type {{id: string}} */ s) => s.id);
/** The labels a lesson's labeled part may carry. */
export const partLabels = Object.keys(standard.labels);
