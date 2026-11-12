// @ts-check
/**
 * What every GCP integration script shares, read and validated before it is used (docs/architecture.md section 3: a
 * fact changing is a data edit, and policy is data with a contract, never a literal in code):
 *
 *   infra/gcp-integration/environment.json   the environment's facts (contract gcp-integration/environment): the project,
 *                                            region, state bucket and prefix, the workspace the estate plans in now and
 *                                            the ones it left, and the infrastructure key's vault reference
 *   scripts/gcp-integration/limits.json      the tooling's waits, timeouts and limits (contract gcp-integration/limits)
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readContracted } from './contracts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** @param {string} consequence  what is not done when the file violates its contract */
export const readEnvironment = (consequence) =>
  readContracted(path.join(ROOT, 'infra', 'gcp-integration', 'environment.json'), 'environment', 'infra/gcp-integration/environment.json', consequence);

/** @param {string} consequence  what is not done when the file violates its contract */
export const readLimits = (consequence) =>
  readContracted(path.join(ROOT, 'scripts', 'gcp-integration', 'limits.json'), 'limits', 'scripts/gcp-integration/limits.json', consequence);

/**
 * Where an OpenTofu configuration states the environment differently from environment.json: its gcs backend's bucket
 * and prefix, and the defaults of its project and region variables, each read as written (a block's attribute set to a
 * quoted string). One line per difference, a value not stated counting as one; [] when they agree.
 * @param {string} configuration  the .tf files, joined
 * @param {{project: string, region: string, stateBucket: string, statePrefix: string}} environment
 * @returns {string[]}
 */
export function environmentDifferences(configuration, environment) {
  /** The body of the first block whose head matches, braces nested, or null. @param {string} head  a regular expression */
  const block = (head) => {
    const opened = new RegExp(`(?:^|\\n)[ \\t]*${head}[ \\t]*\\{`).exec(configuration);
    if (!opened) return null;
    const from = opened.index + opened[0].length;
    for (let i = from, depth = 1; i < configuration.length; i++) {
      if (configuration[i] === '{') depth++;
      else if (configuration[i] === '}' && --depth === 0) return configuration.slice(from, i);
    }
    return null;
  };
  /** The quoted value an attribute of a block's body is set to, or null. @param {string | null} body @param {string} name */
  const attribute = (body, name) => (body === null ? null : new RegExp(`(?:^|\\n)[ \\t]*${name}[ \\t]*=[ \\t]*"([^"\\n]*)"`).exec(body)?.[1] ?? null);
  const backend = block('backend[ \\t]+"gcs"');
  /** @type {[string, string | null, string][]} */
  const stated = [
    ["the gcs backend's bucket", attribute(backend, 'bucket'), environment.stateBucket],
    ["the gcs backend's prefix", attribute(backend, 'prefix'), environment.statePrefix],
    ["the project variable's default", attribute(block('variable[ \\t]+"project"'), 'default'), environment.project],
    ["the region variable's default", attribute(block('variable[ \\t]+"region"'), 'default'), environment.region],
  ];
  return stated.filter(([, found, wanted]) => found !== wanted).map(([what, found, wanted]) => `${what} is ${found === null ? 'not stated' : found}, not ${wanted}`);
}

/**
 * A configuration that names the environment must name it as environment.json does: when it names another project,
 * region or state bucket, say which and exit with 1, before anything is inspected, made or sent.
 * @param {{project?: string, region?: string, stateBucket?: string}} named  what the configuration names
 * @param {{project: string, region: string, stateBucket: string}} environment
 * @param {string} label  the configuration as the repository names it
 * @param {string} consequence  what is therefore not done
 */
export function refuseOtherEnvironment(named, environment, label, consequence) {
  const differs = /** @type {const} */ (['project', 'region', 'stateBucket'])
    .filter((k) => named[k] !== undefined && named[k] !== environment[k])
    .map((k) => `${label} names ${k} ${named[k]}, infra/gcp-integration/environment.json ${environment[k]}`);
  if (!differs.length) return;
  console.error(`${label} and infra/gcp-integration/environment.json disagree; ${consequence}:\n  ${differs.join('\n  ')}`);
  process.exit(1);
}
