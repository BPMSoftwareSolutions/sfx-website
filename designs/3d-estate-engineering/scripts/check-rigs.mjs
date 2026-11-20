// A rig author's check of kind families, computed with no browser (design draft, never ships).
//   node designs/3d-estate-engineering/scripts/check-rigs.mjs [family ...]      every family when none is named
// For each family file named: it passes contracts/estate-kinds.draft.schema.json; every kind moves when triggered (an action
// for each action data/catalog.json's triggers name, or a circuit it is composed of); every joint is attached where its parts
// meet (scripts/rig-checks.mjs); each joint comes after its parent with its home inside its range; every action runs from
// at 0 to at 1 inside its joints' ranges; and no two kinds of any family draw the same object. Prints one line per problem
// and exits 1 when there is any.
import { join } from 'node:path';
import { design, makeAjv, readJson } from './approval.mjs';
import { rigFindings } from './rig-checks.mjs';

const catalog = readJson(join(design, 'data/catalog.json'));
const all = Object.fromEntries(catalog.families.map((f) => [f, readJson(join(design, 'data/kinds', `${f}.json`))]));
const named = process.argv.slice(2).length ? process.argv.slice(2) : catalog.families;
const valid = makeAjv().validator('estate-kinds.draft.schema.json');
const problems = [];
for (const f of named) {
	if (!all[f]) { problems.push(`${f}: no such family in data/catalog.json`); continue; }
	if (!valid(all[f])) for (const e of valid.errors.slice(0, 8)) problems.push(`${f}${e.instancePath}: ${e.message}`);
	const kinds = Object.fromEntries(Object.entries(all[f].kinds));
	const { moves, attached } = rigFindings(kinds, catalog.triggers);
	problems.push(...moves, ...attached);
	for (const [id, k] of Object.entries(kinds)) {
		const rig = !('type' in k.object) && k.object.rig;
		if (!rig) continue;
		rig.joints.forEach((j, i) => {
			if (j.parent && !rig.joints.slice(0, i).some((q) => q.id === j.parent)) problems.push(`${id} ${j.id}: its parent ${j.parent} is not a joint before it`);
			if (!(j.min < j.max) || j.home < j.min || j.home > j.max) problems.push(`${id} ${j.id}: home ${j.home} is outside ${j.min} to ${j.max}`);
		});
		const range = new Map(rig.joints.map((j) => [j.id, j]));
		for (const [name, a] of Object.entries(rig.actions ?? {})) {
			const at = a.keys.map((x) => x.at);
			if (at[0] !== 0 || at.at(-1) !== 1 || at.some((v, i) => i && v < at[i - 1])) problems.push(`${id} action ${name}: keys run from at 0 to at 1, in order`);
			for (const key of a.keys) for (const [j, v] of Object.entries(key.joints)) {
				const J = range.get(j);
				if (!J) problems.push(`${id} action ${name}: ${j} is no joint of it`);
				else if (v < J.min || v > J.max) problems.push(`${id} action ${name}: ${j} ${v} is outside ${J.min} to ${J.max}`);
			}
		}
	}
}
// No two kinds of any family draw the same object, fixed parts and moving parts together.
const seen = new Map();
for (const [f, fam] of Object.entries(all)) for (const [id, k] of Object.entries(fam.kinds)) {
	const drawn = JSON.stringify('type' in k.object ? { type: k.object.type } : [k.object.parts, k.object.rig ? k.object.rig.joints.map((j) => j.parts) : []]);
	if (seen.has(drawn)) problems.push(`${id} (${f}) draws the same object as ${seen.get(drawn)}`); else seen.set(drawn, `${id} (${f})`);
}
for (const p of problems) console.log(p);
console.log(problems.length ? `${problems.length} problem(s) in ${named.join(', ')}` : `ok: ${named.join(', ')}`);
process.exit(problems.length ? 1 : 0);
