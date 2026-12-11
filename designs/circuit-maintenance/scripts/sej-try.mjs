// node designs/circuit-maintenance/scripts/sej-try.mjs <expression> <scope> [<expected answer>]
//   Runs one SEJ expression on a scope the way the kernels evaluate it (js/sej.js, held to the kernels' own evaluator by
//   scripts/kernel-read.mjs --check) and prints what it answers, or the code it was refused with. Each argument is JSON text or the path
//   of a JSON file. A scope is what the expression reads: `input` (the capability's input, with each earlier step's answer under its
//   step's name) and whatever it binds. Given an expected answer, it exits 1 when the expression answers anything else, so a scene's
//   preview can be checked before it's written down.
//
//   node designs/circuit-maintenance/scripts/sej-try.mjs '{"op":"path","path":"ticker"}' '{"input":{"ticker":"MCD"}}' '"MCD"'
import fs from 'node:fs';
import { preview } from '../js/sej.js';

const json = (/** @type {string} */ a) => JSON.parse(fs.existsSync(a) ? fs.readFileSync(a, 'utf8') : a);
const [expression, scope, expected] = process.argv.slice(2);
if (!expression || !scope) {
  console.error('usage: sej-try.mjs <expression> <scope> [<expected answer>]');
  process.exit(2);
}
const got = preview(json(expression), json(scope));
console.log(JSON.stringify(got.refused === undefined ? got.value : { refused: got.refused }));
if (expected !== undefined && JSON.stringify(got) !== JSON.stringify({ value: json(expected) })) {
  console.error('expected ' + JSON.stringify(json(expected)));
  process.exit(1);
}
