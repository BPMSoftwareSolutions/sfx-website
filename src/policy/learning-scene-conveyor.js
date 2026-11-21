// @ts-check
import { loadData } from '../lib/data.js';

export const conveyorPolicy = Object.freeze(loadData('policy/learning-scene-conveyor.json'));
export const worldQuestions = Object.freeze(loadData('policy/learning-scene-world-questions.json'));
export const estateQuestions = Object.freeze(loadData('policy/learning-scene-estate-questions.json'));
