// Flight-local checkpoint: actual source/browser/estate observations are written by the Frontier executor.
import fs from 'node:fs';
const input=JSON.parse(process.argv[2]);
const observation=JSON.parse(fs.readFileSync(input.observationPath,'utf8'));
console.log(JSON.stringify(observation));
