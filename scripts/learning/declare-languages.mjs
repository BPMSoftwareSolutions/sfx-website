// @ts-check
/**
 * Declare source-language profiles from the approved design into the Learning Studio's source policy
 * (src/policy/learning-source.json), as the port tools do:
 *
 *   import { declareLanguages } from './declare-languages.mjs';
 *   declareLanguages(['xml', 'sql', 'hcl']);
 *
 * Reads data/source-languages.json of designs/sidefx-learning-studio-enterprise-v04 and writes each named profile once,
 * one rule per line, before the Markdown profile; a language the policy already declares is left as it is. It writes
 * nothing the design does not say. After a run: node scripts/contracts/generate.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SOURCE_POLICY = path.join(ROOT, 'src/policy/learning-source.json');
const PROPOSED = path.join(ROOT, 'designs/sidefx-learning-studio-enterprise-v04/data/source-languages.json');

/** One rule per line, as the policy file keeps its grammars. @param {any} profile */
function profileText(profile) {
  const rules = profile.grammar.rules.map((/** @type {any} */ r) => `          { "role": ${JSON.stringify(r.role)}, "pattern": ${JSON.stringify(r.pattern)} }`).join(',\n');
  return `{
      "kind": ${JSON.stringify(profile.kind)},
      "extensions": ${JSON.stringify(profile.extensions).replace(/","/g, '", "')},
      "fences": ${JSON.stringify(profile.fences).replace(/","/g, '", "')},
      "tabWidth": ${profile.tabWidth},
      "grammar": {
        "rules": [
${rules}
        ]
      }
    }`;
}

/**
 * @param {string[]} ids the design's language ids to declare
 * @returns {string[]} the ids newly declared
 */
export function declareLanguages(ids) {
  const proposed = JSON.parse(fs.readFileSync(PROPOSED, 'utf8')).languages;
  let policy = fs.readFileSync(SOURCE_POLICY, 'utf8');
  /** @type {string[]} */
  const added = [];
  for (const id of ids) {
    if (Object.hasOwn(JSON.parse(policy).languages, id)) continue;
    if (!proposed[id]) throw new Error(`data/source-languages.json declares no ${id}`);
    policy = policy.replace('    "markdown": {', `    ${JSON.stringify(id)}: ${profileText(proposed[id])},\n    "markdown": {`);
    added.push(id);
  }
  JSON.parse(policy);
  fs.writeFileSync(SOURCE_POLICY, policy);
  return added;
}
