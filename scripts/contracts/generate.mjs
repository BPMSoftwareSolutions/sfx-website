// @ts-check
/**
 * Contract generator. Everything it writes is derived, never hand-edited:
 *
 *   contracts/generated/<name>.json        enum schemas emitted from sources of truth (manifest "enums"),
 *                                          so cross-references are plain $refs instead of hand-written checks
 *   src/generated/validators/<name>.js     dependency-free ESM validators compiled from schemas
 *                                          (manifest "validators") for runtime use
 *   scripts/<tool>/generated/<name>.js     the same for what only a repository tool runs (manifest "bundles", v7):
 *                                          never shipped, since the image carries src/ only
 *   design tokens (manifest "tokens")      the :root region of a stylesheet (between the
 *                                          @generated tokens:start/end markers) and src/generated/tokens.js
 *   what runs CI                           the path lists of .github/workflows/ci-cd.yml (between the
 *                                          @generated ci-inputs:start/end markers): scripts/contracts/ci-inputs.mjs
 *
 * Usage:
 *   node scripts/contracts/generate.mjs           write generated files
 *   node scripts/contracts/generate.mjs --check   exit 1 if any generated file is stale (CI)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import standaloneImport from 'ajv/dist/standalone/index.js';
import { ROOT, DRAFT, ID_BASE, GENERATED_BANNER, GENERATED_SCHEMA_DIR, EDITOR_DIR, RUNTIME_DATA_OUT, GENERATING, createAjv, expandSources, loadManifest, loadSchemaFiles, loadSource, rel } from './lib.mjs';
import { ciWorkflow } from './ci-inputs.mjs';

/** @type {typeof import('ajv/dist/standalone/index.js').default} */
// @ts-ignore - CJS default interop
const standaloneCode = standaloneImport.default ?? standaloneImport;

/**
 * Ajv's standalone output may `require()` a few tiny runtime helpers. The production image has no
 * node_modules, so each known helper is inlined; anything unknown fails generation loudly.
 */
const INLINE_HELPERS = {
  // Counts Unicode code points (surrogate pairs count once), matching how users perceive length.
  'ajv/dist/runtime/ucs2length':
    'function(str){let length=0;let pos=0;const len=str.length;let value;while(pos<len){length++;value=str.charCodeAt(pos++);if(value>=0xd800&&value<=0xdbff&&pos<len){value=str.charCodeAt(pos);if((value&0xfc00)===0xdc00)pos++;}}return length;}',
  // Structural equality for uniqueItems/const/enum on objects (same algorithm as fast-deep-equal).
  'ajv/dist/runtime/equal':
    'function equal(a,b){if(a===b)return true;if(a&&b&&typeof a=="object"&&typeof b=="object"){if(a.constructor!==b.constructor)return false;var length,i,keys;if(Array.isArray(a)){length=a.length;if(length!=b.length)return false;for(i=length;i--!==0;)if(!equal(a[i],b[i]))return false;return true;}if(a.constructor===RegExp)return a.source===b.source&&a.flags===b.flags;if(a.valueOf!==Object.prototype.valueOf)return a.valueOf()===b.valueOf();if(a.toString!==Object.prototype.toString)return a.toString()===b.toString();keys=Object.keys(a);length=keys.length;if(length!==Object.keys(b).length)return false;for(i=length;i--!==0;)if(!Object.prototype.hasOwnProperty.call(b,keys[i]))return false;for(i=length;i--!==0;){var key=keys[i];if(!equal(a[key],b[key]))return false;}return true;}return a!==a&&b!==b;}',
};

/** JSDoc type for every generated validator export: a predicate that records `errors` like Ajv's. */
const VALIDATOR_TYPE =
  '((data: unknown, context?: any) => boolean) & {errors?: Array<{instancePath: string, schemaPath: string, keyword: string, message?: string, params: Record<string, any>}> | null}';

/**
 * Give each exported validator an explicit type, so code reading `validate.errors` type-checks
 * (Ajv assigns `errors` inside the function body, which type inference can't see).
 * @param {string} code
 */
function typeExports(code) {
  return code.replace(/^export const (\w+) = (\w+);$/gm, `/** @type {${VALIDATOR_TYPE}} */\nexport const $1 = $2;`);
}

/** @param {string} code */
function inlineHelpers(code) {
  let out = code.replace(/require\("([^"]+)"\)\.default/g, (match, mod) => {
    const helper = INLINE_HELPERS[/** @type {keyof typeof INLINE_HELPERS} */ (mod)];
    if (!helper) throw new Error(`Generated validator needs runtime helper "${mod}". Add it to INLINE_HELPERS or avoid the keyword that needs it.`);
    return `(${helper})`;
  });
  if (/\brequire\(|^\s*import\s/m.test(out)) throw new Error('Generated validator still imports something; runtime validators must be dependency-free.');
  return typeExports(out);
}

/** @param {import('./lib.mjs').EnumEntry} entry */
async function enumValues(entry) {
  if (entry.from.dir) {
    const dir = path.join(ROOT, entry.from.dir);
    const suffix = entry.from.suffix ?? '';
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(suffix))
      .map((f) => f.slice(0, f.length - suffix.length))
      .sort();
  }
  const value = await loadSource({ module: entry.from.module, export: entry.from.export });
  if (entry.pick === 'self') return value;
  if (entry.pick === 'keys') return Object.keys(value);
  if (!Array.isArray(value)) throw new Error(`${entry.name}: pick "${entry.pick}" needs an array source`);
  return value.map((item) => item[entry.pick]);
}

/**
 * Build every generated file in memory: path -> contents.
 * Enums are built first because validators may $ref them.
 */
export async function buildGenerated() {
  const manifest = loadManifest();
  /** @type {Map<string, string>} */
  const files = new Map();

  for (const entry of manifest.enums) {
    const values = await enumValues(entry);
    if (!Array.isArray(values) || values.some((v) => typeof v !== 'string')) throw new Error(`${entry.name}: enum values must be a list of strings`);
    if (new Set(values).size !== values.length) throw new Error(`${entry.name}: duplicate values in source`);
    // An empty source (e.g. no open careers roles) means NO value is accepted. JSON Schema says an
    // `enum` SHOULD have at least one element and Ajv refuses `enum: []`, so the generated schema is
    // `not: {}`, which matches nothing (and compiles the same way into standalone validators and bundles).
    const schema = {
      $schema: DRAFT,
      $id: `${ID_BASE}generated/${entry.name}.json`,
      $comment: values.length
        ? GENERATED_BANNER
        : `${GENERATED_BANNER} The source currently yields no values, so this schema accepts no value: Ajv refuses an empty "enum", and "not": {} is the schema that matches nothing.`,
      ...(entry.description ? { description: entry.description } : {}),
      type: 'string',
      ...(values.length ? { enum: values } : { not: {} }),
    };
    files.set(path.join(GENERATED_SCHEMA_DIR, `${entry.name}.json`), `${JSON.stringify(schema, null, 2)}\n`);
  }

  // Dispatch schemas: `discriminator` value -> that file's subschema, one if/then branch per schema
  // file in a directory. Replaces hand-written per-type branch lists (e.g. lead `type` -> form fields).
  for (const d of manifest.dispatches ?? []) {
    if (d.from.module) {
      // A declared list (manifest v6): each entry {value, schema} becomes one branch, so a rule declared as data
      // (e.g. a declared service's input bound) is enforced as a schema constraint (docs/gcp-integration-plan.md GD11).
      const entries = await loadSource({ module: d.from.module, export: /** @type {string} */ (d.from.export) });
      if (!Array.isArray(entries)) throw new Error(`dispatch ${d.name}: ${d.from.module} ${d.from.export} is not an array`);
      const values = entries.map((e) => e?.value);
      if (values.some((v) => typeof v !== 'string') || new Set(values).size !== values.length) throw new Error(`dispatch ${d.name}: entries need unique string values`);
      const listed = {
        $schema: DRAFT,
        $id: `${ID_BASE}generated/${d.name}.json`,
        $comment: entries.length ? GENERATED_BANNER : `${GENERATED_BANNER} The source currently yields no entries, so every value is accepted by this dispatch; the discriminator's own enum still refuses it.`,
        ...(d.description ? { description: d.description } : {}),
        allOf: entries.map((e) => ({
          if: { type: 'object', required: [d.discriminator], properties: { [d.discriminator]: { const: e.value } } },
          then: e.schema,
        })),
      };
      files.set(path.join(GENERATED_SCHEMA_DIR, `${d.name}.json`), `${JSON.stringify(listed, null, 2)}\n`);
      continue;
    }
    const dir = path.join(ROOT, /** @type {string} */ (d.from.dir));
    const branches = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(/** @type {string} */ (d.from.suffix)))
      .sort()
      .map((f) => {
        const value = f.slice(0, f.length - /** @type {string} */ (d.from.suffix).length);
        const schema = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (typeof schema.$id !== 'string') throw new Error(`dispatch ${d.name}: ${f} has no $id`);
        return {
          if: { type: 'object', required: [d.discriminator], properties: { [d.discriminator]: { const: value } } },
          then: { $ref: `${schema.$id}${d.pointer ?? ''}` },
        };
      });
    if (!branches.length) throw new Error(`dispatch ${d.name}: no schemas in ${d.from.dir}`);
    const schema = {
      $schema: DRAFT,
      $id: `${ID_BASE}generated/${d.name}.json`,
      $comment: GENERATED_BANNER,
      ...(d.description ? { description: d.description } : {}),
      allOf: branches,
    };
    files.set(path.join(GENERATED_SCHEMA_DIR, `${d.name}.json`), `${JSON.stringify(schema, null, 2)}\n`);
  }

  // The visual editor starts each new block with its declaration example, and offers the formats
  // the binding contract actually supports.
  const outcomePrimitives = manifest.enums.find((entry) => entry.name === 'outcome-primitives');
  if (outcomePrimitives) {
    const dir = path.join(ROOT, outcomePrimitives.from.dir);
    const names = await enumValues(outcomePrimitives);
    const examples = Object.fromEntries(names.map((name) => {
      const file = path.join(dir, `${name}${outcomePrimitives.from.suffix}`);
      const declaration = JSON.parse(fs.readFileSync(file, 'utf8')).$defs.declaration;
      const example = declaration.examples?.[0];
      if (example?.primitive !== name) throw new Error(`outcome primitive ${name}: missing declaration example`);
      return [name, example];
    }));
    const definitions = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts/workbench/outcome-defs.schema.json'), 'utf8')).$defs;
    const formats = Object.values(definitions).map((definition) => definition.properties?.as?.const).filter(Boolean);
    const module = `// ${GENERATED_BANNER}\n// Source: contracts/workbench/primitives and contracts/workbench/outcome-defs.schema.json.\n`
      + `export const examples = Object.freeze(${JSON.stringify(examples, null, 2)});\n`
      + `export const formats = Object.freeze(${JSON.stringify(formats)});\n`;
    files.set(path.join(ROOT, 'src/generated/outcome-primitive-examples.js'), module);
  }

  // Design tokens: one data file -> the :root region of a hand-authored stylesheet, JS constants,
  // and static assets rendered from templates ({{token:<name>}} placeholders).
  for (const t of manifest.tokens ?? []) {
    const { cssPath, css, jsPath, js, templates } = buildTokens(t);
    files.set(cssPath, css);
    files.set(jsPath, js);
    for (const [file, contents] of templates) files.set(file, contents);
  }

  // What runs CI: the workflow's path lists, computed from the files CI reads (scripts/contracts/ci-inputs.mjs).
  const ci = ciWorkflow();
  files.set(ci.file, ci.contents);

  // Fieldset schemas: an object keyed by each file's base name whose value must have EXACTLY the
  // property names found at `pointer` in that file. Lets copy/presentation files be checked against the
  // contracts they describe (e.g. form copy must cover exactly each lead form's fields), plus
  // `$defs.everyKey` for objects that only need one entry per file.
  for (const fs_ of manifest.fieldsets ?? []) {
    const dir = path.join(ROOT, fs_.from.dir);
    /** @type {Record<string, unknown>} */
    const properties = {};
    const ids = [];
    for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(fs_.from.suffix)).sort()) {
      const id = f.slice(0, f.length - fs_.from.suffix.length);
      const doc = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      const target = fs_.pointer.split('/').slice(1).reduce((node, key) => node?.[key.replace(/~1/g, '/').replace(/~0/g, '~')], doc);
      if (!target || typeof target !== 'object') throw new Error(`fieldset ${fs_.name}: ${f} has nothing at ${fs_.pointer}`);
      const names = Object.keys(target);
      ids.push(id);
      properties[id] = { type: 'object', required: names, propertyNames: { enum: names } };
    }
    if (!ids.length) throw new Error(`fieldset ${fs_.name}: no files in ${fs_.from.dir}`);
    const schema = {
      $schema: DRAFT,
      $id: `${ID_BASE}generated/${fs_.name}.json`,
      $comment: GENERATED_BANNER,
      ...(fs_.description ? { description: fs_.description } : {}),
      type: 'object',
      required: ids,
      additionalProperties: false,
      properties,
      $defs: { everyKey: { type: 'object', required: ids } },
    };
    files.set(path.join(GENERATED_SCHEMA_DIR, `${fs_.name}.json`), `${JSON.stringify(schema, null, 2)}\n`);
  }

  // Editor bundles: for every data file the manifest validates that points "$schema" at its contract,
  // emit contracts/editor/<contract path> with all external refs inlined. Uses the generated schemas
  // computed above (not stale copies on disk), so bundles always inline the current enums.
  const byId = new Map(loadSchemaFiles().map((s) => [s.schema.$id, s.schema]));
  /** @type {Map<string, string>} */
  const relById = new Map(loadSchemaFiles().filter((s) => !s.generated).map((s) => [s.schema.$id, s.rel]));
  for (const [file, contents] of files) {
    if (file.startsWith(GENERATED_SCHEMA_DIR + path.sep)) {
      const schema = JSON.parse(contents);
      byId.set(schema.$id, schema);
    }
  }
  for (const target of editorTargets(manifest, relById)) {
    if (files.has(target.out)) continue;
    files.set(target.out, `${JSON.stringify(bundleSchema(target.schemaId, byId), null, 2)}\n`);
  }

  // The estate prompt receives this one self-contained response contract. The response is still
  // checked by the compiled candidate validator before the website projects it.
  const sceneCandidateId = `${ID_BASE}workbench/learning-scene-candidate/v2.json`;
  const { $comment: _editorNote, ...responseSchema } = bundleSchema(sceneCandidateId, byId);
  files.set(path.join(ROOT, 'src/generated/learning-scene-response-schema.js'),
    `// ${GENERATED_BANNER}\n// Source schema: ${sceneCandidateId}\nexport const responseSchema = ${JSON.stringify(responseSchema, null, 2)};\n`);

  const responseSchemas = Object.fromEntries(['world-brief', 'world-plan', 'world-review', 'estate-plan'].map((station) => {
    const id = ID_BASE + 'workbench/scene-conveyor/' + station + '/v1.json';
    const { $schema, $comment, ...shape } = bundleSchema(id, byId);
    return [station, shape];
  }));
  files.set(path.join(ROOT, 'src/generated/scene-conveyor-response-schemas.js'),
    '// ' + GENERATED_BANNER + '\nexport const responseSchemas = ' + JSON.stringify(responseSchemas, null, 2) + ';\n');

  // The workspace coach's model contracts as authored (with their $ids and the references between them), for the coach engine: it builds
  // the schema a model is asked under from them (src/lib/workspace/coach.js wireSchema). The image carries src/ only, never contracts/.
  const coachSchemas = Object.fromEntries(['answer', 'proposal', 'explanation'].map((name) => [name, byId.get(`${ID_BASE}workbench/workspace-coach/${name}/v1.json`)]));
  files.set(path.join(ROOT, 'src/generated/workspace-coach-schemas.js'),
    '// ' + GENERATED_BANNER + '\n// Source schemas: contracts/workbench/workspace-coach/{answer,proposal,explanation}.schema.json, as authored.\nexport const coachSchemas = ' + JSON.stringify(coachSchemas, null, 2) + ';\n');

  // Published contracts (manifest `published`): a self-contained bundle served from public/ at the contract's
  // own $id URL, so anyone can validate their own data against it, e.g. the Observational Lens record format.
  for (const id of manifest.published ?? []) {
    const out = path.join(ROOT, 'public', ...new URL(id).pathname.split('/').filter(Boolean));
    // The editor bundle drops $id and carries an editor note; a published contract keeps its identity and its own $comment.
    const { $schema, $comment: _editorNote, ...rest } = bundleSchema(id, byId);
    const own = byId.get(id)?.$comment;
    const published = {
      $schema,
      $id: id,
      $comment: `Published by sidefx.io; self-contained (every external $ref is inlined under $defs). GENERATED from contracts/ by scripts/contracts/generate.mjs.${own ? ` ${own}` : ''}`,
      ...rest,
    };
    files.set(out, `${JSON.stringify(published, null, 2)}\n`);
  }

  // Write generated schemas to disk before compiling validators (the Ajv instance loads schemas from disk).
  return { manifest, files };
}

/**
 * Data files the manifest validates that carry a "$schema" editor pointer, with the bundle each one
 * must point at: contracts/editor/<path of its contract under contracts/>.
 * @param {import('./lib.mjs').Manifest} manifest
 * @param {Map<string, string>} relById  authored schema $id -> repo-relative path
 */
export function editorTargets(manifest, relById) {
  /** @type {{dataFile: string, schemaId: string, out: string, pointer: string}[]} */
  const out = [];
  // Directory sources (manifest v7) count file by file: a file one of them accepts may point at its bundle too.
  for (const src of expandSources(manifest.sources)) {
    if (!src.file) continue;
    const dataFile = path.join(ROOT, src.file);
    const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.$schema !== 'string') continue;
    // An absolute $schema (e.g. the JSON Schema draft URI) marks a file that is itself a schema
    // (contracts/lead-form/*.schema.json), not content: it keeps its meta-schema pointer.
    if (/^[a-z][a-z0-9+.-]*:/i.test(data.$schema)) continue;
    const contractRel = relById.get(src.schema);
    if (!contractRel) throw new Error(`editor bundle: ${src.file} is validated by ${src.schema}, which is not an authored contract`);
    const bundle = path.join(EDITOR_DIR, ...contractRel.replace(/^contracts\//, '').split('/'));
    const pointer = path.relative(path.dirname(dataFile), bundle).split(path.sep).join('/');
    out.push({ dataFile, schemaId: src.schema, out: bundle, pointer });
  }
  return out;
}

export const TOKENS_START = '/* @generated tokens:start */';
export const TOKENS_END = '/* @generated tokens:end */';

/** @param {string} name kebab-case token name -> camelCase JS key */
const camel = (name) => name.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

/**
 * The token data's shape is enforced by its contract (contracts/design/tokens.schema.json, a manifest
 * source); this only re-checks what generation itself depends on.
 * @param {import('./lib.mjs').TokensEntry} t
 */
function buildTokens(t) {
  /** @type {{colorScheme: string, tokens: {name: string, value: string, rgb?: true}[]}} */
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, t.source), 'utf8'));
  const names = new Set(data.tokens.map((tok) => tok.name));
  const lines = [`  color-scheme:${data.colorScheme};`];
  for (const tok of data.tokens) {
    if (/[;{}<>\n]/.test(tok.value)) throw new Error(`tokens ${t.source}: "${tok.name}" value would break out of its declaration`);
    lines.push(`  --${tok.name}:${tok.value};`);
    if (tok.rgb) {
      const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(tok.value);
      if (!m) throw new Error(`tokens ${t.source}: "${tok.name}" has rgb:true but is not a 6-digit lowercase hex color`);
      const rgbName = `${tok.name}-rgb`;
      if (names.has(rgbName)) throw new Error(`tokens ${t.source}: "${rgbName}" is derived from "${tok.name}" and cannot also be declared`);
      lines.push(`  --${rgbName}:${[m[1], m[2], m[3]].map((h) => parseInt(h, 16)).join(',')};`);
    }
  }
  const region = `${TOKENS_START}\n/* ${GENERATED_BANNER} Source: ${t.source} */\n:root{\n${lines.join('\n')}\n}\n${TOKENS_END}`;

  const cssPath = path.join(ROOT, t.css);
  const current = normalize(fs.readFileSync(cssPath, 'utf8'));
  const start = current.indexOf(TOKENS_START);
  const end = current.indexOf(TOKENS_END);
  if (start < 0 || end < start || current.indexOf(TOKENS_START, start + 1) >= 0 || current.indexOf(TOKENS_END, end + 1) >= 0) {
    throw new Error(`tokens: ${t.css} must contain exactly one "${TOKENS_START}" ... "${TOKENS_END}" region`);
  }
  const css = current.slice(0, start) + region + current.slice(end + TOKENS_END.length);

  const entries = data.tokens.map((tok) => `  ${camel(tok.name)}: ${JSON.stringify(tok.value)},`);
  const js =
    `// ${GENERATED_BANNER}\n// Source: ${t.source}\n\n` +
    `/** Design token values (the custom properties in ${t.css}), for JavaScript that needs them, e.g. inline SVG colors. */\n` +
    `export const tokens = Object.freeze({\n${entries.join('\n')}\n});\n`;

  // Static assets that must use brand values (favicon, web manifest, ...): render each template by
  // replacing {{token:<name>}} with the token's value. Unknown names fail generation.
  const values = new Map(data.tokens.map((tok) => [tok.name, tok.value]));
  /** @type {Map<string, string>} */
  const templates = new Map();
  for (const tpl of t.templates ?? []) {
    const source = normalize(fs.readFileSync(path.join(ROOT, tpl.from), 'utf8'));
    const rendered = source.replace(/\{\{token:([a-z0-9-]+)\}\}/g, (_, name) => {
      if (!values.has(name)) throw new Error(`template ${tpl.from}: unknown token "${name}"`);
      return /** @type {string} */ (values.get(name));
    });
    if (/\{\{/.test(rendered)) throw new Error(`template ${tpl.from}: unrecognized {{...}} placeholder`);
    templates.set(path.join(ROOT, tpl.to), rendered);
  }
  return { cssPath, css, jsPath: path.join(ROOT, t.js), js, templates };
}

/**
 * Editor bundle: a self-contained copy of one contract. Every $ref to another schema document is
 * inlined under $defs (with that document's own internal refs re-pointed into its copy), so an editor
 * can validate a content file fully without resolving https://www.sidefx.io/... ids. CI never uses
 * bundles; the contract suite proves each bundle accepts what its contract accepts.
 * @param {string} rootId
 * @param {Map<string, Record<string, any>>} byId
 */
export function bundleSchema(rootId, byId) {
  const root = byId.get(rootId);
  if (!root) throw new Error(`editor bundle: unknown schema ${rootId}`);
  /** @type {Map<string, string>} */
  const keyFor = new Map();
  /** @type {string[]} */
  const queue = [];
  /** @param {string} id */
  const keyOf = (id) => {
    if (!keyFor.has(id)) {
      if (!byId.has(id)) throw new Error(`editor bundle for ${rootId}: unresolvable $ref target ${id}`);
      keyFor.set(id, `bundled:${id.slice(ID_BASE.length).replace(/\.json$/, '').replace(/[^A-Za-z0-9-]+/g, '.')}`);
      queue.push(id);
    }
    return /** @type {string} */ (keyFor.get(id));
  };
  /** @param {unknown} node @param {string} docId @param {boolean} isRoot @returns {any} */
  const rewrite = (node, docId, isRoot) => {
    if (Array.isArray(node)) return node.map((n) => rewrite(n, docId, isRoot));
    if (!node || typeof node !== 'object') return node;
    /** @type {Record<string, any>} */
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === '$ref' && typeof v === 'string') {
        const [base, frag = ''] = new URL(v, docId).href.split('#');
        const pointer = frag ? `/${frag.replace(/^\//, '')}` : '';
        out.$ref = base === docId && isRoot ? `#${pointer}` : `#/$defs/${keyOf(base)}${pointer}`;
      } else out[k] = rewrite(v, docId, isRoot);
    }
    return out;
  };

  const { $id: _ignored, ...rootRest } = root;
  const bundled = rewrite(rootRest, rootId, true);
  /** @type {Record<string, any>} */
  const embedded = {};
  while (queue.length) {
    const id = /** @type {string} */ (queue.shift());
    const { $id: _id, $schema: _s, ...doc } = /** @type {Record<string, any>} */ (byId.get(id));
    embedded[/** @type {string} */ (keyFor.get(id))] = rewrite(doc, id, false);
  }
  return {
    $schema: bundled.$schema,
    $comment: `${GENERATED_BANNER} Editor bundle of ${rootId}: every external $ref is inlined under $defs. CI validates against the contract itself.`,
    ...Object.fromEntries(Object.entries(bundled).filter(([k]) => k !== '$schema' && k !== '$comment')),
    $defs: { ...(bundled.$defs ?? {}), ...embedded },
  };
}

/**
 * Data files the image ships (manifest sources whose `file` is under src/), grouped by file.
 * @param {import('./lib.mjs').Manifest} manifest
 */
export function runtimeDataSources(manifest) {
  /** @type {Map<string, string[]>} */
  const byFile = new Map();
  for (const s of manifest.sources) {
    if (!s.file || !s.file.startsWith('src/')) continue;
    byFile.set(s.file, [...(byFile.get(s.file) ?? []), s.schema]);
  }
  return byFile;
}

/** @param {import('./lib.mjs').Manifest} manifest */
function buildValidators(manifest) {
  /** @type {Map<string, string>} */
  const files = new Map();
  const bundles = manifest.bundles ?? [];
  const ajv = createAjv({ code: { source: true, esm: true, lines: true } });

  // Runtime data contracts: one module, one compiled validator per schema, mapped per shipped data
  // file. Derived entirely from the manifest; src/content/load.js validates every load against it.
  // Compiled with inlineRefs:false so each shared $ref target (enums, blocks, rich text) is emitted once.
  const dataAjv = createAjv({ code: { source: true, esm: true, lines: true }, inlineRefs: false });
  const dataFiles = runtimeDataSources(manifest);
  const dataSchemas = [...new Set([...dataFiles.values()].flat())].sort();
  /** @type {Map<string, string>} */
  const exportName = new Map(dataSchemas.map((id, i) => [id, `contract${i}`]));
  for (const id of dataSchemas) if (!dataAjv.getSchema(id)) throw new Error(`runtime data contract: unknown schema ${id}`);
  let dataCode = dataSchemas.length ? inlineHelpers(standaloneCode(dataAjv, Object.fromEntries([...exportName].map(([id, n]) => [n, id])))) : '';
  if (dataCode && !dataCode.endsWith('\n')) dataCode += '\n';
  const table = [...dataFiles.keys()]
    .sort()
    .map((file) => `  ${JSON.stringify(file)}: Object.freeze([${(dataFiles.get(file) ?? []).map((id) => `Object.freeze({ schema: ${JSON.stringify(id)}, validate: ${exportName.get(id)} })`).join(', ')}]),`)
    .join('\n');
  files.set(
    path.join(ROOT, RUNTIME_DATA_OUT),
    `// ${GENERATED_BANNER}\n// Source: contracts/manifest.json "sources" whose file ships in the image (src/**).\n/* eslint-disable */\n` +
      dataCode +
      `\n/**\n * Contract validators for every data file the image ships, keyed by repo-relative path.\n` +
      ` * @type {Readonly<Record<string, ReadonlyArray<{schema: string, validate: ((data: unknown) => boolean) & {errors?: Array<{instancePath: string, message?: string, params?: Record<string, unknown>}> | null}}>>>}\n */\n` +
      `export const dataContracts = Object.freeze({\n${table}\n});\n`
  );

  if (!manifest.validators.length && !bundles.length) return files;
  for (const v of manifest.validators) {
    if (!ajv.getSchema(v.schema)) throw new Error(`validator ${v.out}: unknown schema ${v.schema}`);
    const code = inlineHelpers(standaloneCode(ajv, { validate: v.schema }));
    const header = `// ${GENERATED_BANNER}\n// Source schema: ${v.schema}\n/* eslint-disable */\n`;
    files.set(path.join(ROOT, v.out), header + code + (code.endsWith('\n') ? '' : '\n'));
  }
  for (const b of bundles) {
    const dir = path.join(ROOT, b.from.dir);
    const entries = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(b.from.suffix))
      .sort()
      .map((f) => {
        const name = f.slice(0, f.length - b.from.suffix.length);
        if (!/^[A-Za-z_$][A-Za-z0-9_$-]*$/.test(name)) throw new Error(`bundle ${b.out}: "${f}" must have an identifier-like base name`);
        const schema = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (!ajv.getSchema(schema.$id)) throw new Error(`bundle ${b.out}: unknown schema ${schema.$id}`);
        return { name, schema, exportName: `validate_${name.replaceAll('-', '_')}` };
      });
    if (!entries.length) throw new Error(`bundle ${b.out}: no schemas in ${b.from.dir}`);
    const exportsMap = Object.fromEntries(entries.map((e) => [e.exportName, e.schema.$id]));
    if (Object.keys(exportsMap).length !== entries.length) throw new Error(`bundle ${b.out}: schema names collide after converting them to identifiers`);
    let code = inlineHelpers(standaloneCode(ajv, exportsMap));
    if (!code.endsWith('\n')) code += '\n';
    code += `\n/** Schema documents by name (base name of the file in ${b.from.dir}). */\n`;
    code += `export const schemas = ${JSON.stringify(Object.fromEntries(entries.map((e) => [e.name, e.schema])), null, 2)};\n`;
    code += `\n/** Compiled validators by name. */\n`;
    code += `export const validators = { ${entries.map((e) => `${JSON.stringify(e.name)}: ${e.exportName}`).join(', ')} };\n`;
    const header = `// ${GENERATED_BANNER}\n// Source schemas: ${b.from.dir}/*${b.from.suffix}\n/* eslint-disable */\n`;
    files.set(path.join(ROOT, b.out), header + code);
  }
  return files;
}

/** @param {string} s */
const normalize = (s) => s.replace(/\r\n/g, '\n');

/**
 * @param {{check?: boolean}} [opts]
 * @returns {Promise<{stale: string[], written: string[]}>}
 */
export async function generate(opts = {}) {
  // Source modules load their data through src/content/load.js, which validates against the runtime
  // data contracts. Those may be stale or absent while we regenerate them, so validation is paused
  // for imports made during generation (and the module is bootstrapped if it doesn't exist yet).
  const runtimeOut = path.join(ROOT, RUNTIME_DATA_OUT);
  if (!opts.check && !fs.existsSync(runtimeOut)) {
    fs.mkdirSync(path.dirname(runtimeOut), { recursive: true });
    fs.writeFileSync(runtimeOut, `// ${GENERATED_BANNER}\nexport const dataContracts = Object.freeze({});\n`);
  }
  const g = /** @type {any} */ (globalThis);
  const previous = g[GENERATING];
  g[GENERATING] = true;
  let built;
  try {
    built = await buildGenerated();
  } finally {
    g[GENERATING] = previous;
  }
  const { manifest, files } = built;
  const stale = [];
  const written = [];

  /** @param {Map<string, string>} batch */
  const apply = (batch) => {
    for (const [file, contents] of batch) {
      const current = fs.existsSync(file) ? normalize(fs.readFileSync(file, 'utf8')) : null;
      if (current === contents) continue;
      stale.push(rel(file));
      if (!opts.check) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, contents);
        written.push(rel(file));
      }
    }
  };

  apply(files);
  // In check mode with stale enums the validators would compile against old enums; report what we have.
  if (!(opts.check && stale.length)) apply(buildValidators(manifest));

  // Generated files nobody declares any more are stale too.
  const expected = new Set([
    ...files.keys(),
    ...manifest.validators.map((v) => path.join(ROOT, v.out)),
    ...(manifest.bundles ?? []).map((b) => path.join(ROOT, b.out)),
    path.join(ROOT, RUNTIME_DATA_OUT),
  ]);
  /** @param {string} dir @param {boolean} recursive */
  const sweep = (dir, recursive) => {
    if (!fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir)) {
      const file = path.join(dir, f);
      if (fs.statSync(file).isDirectory()) {
        if (recursive) sweep(file, true);
        continue;
      }
      if (expected.has(file)) continue;
      stale.push(`${rel(file)} (orphaned)`);
      if (!opts.check) {
        fs.rmSync(file);
        written.push(`${rel(file)} (removed)`);
      }
    }
  };
  sweep(GENERATED_SCHEMA_DIR, false);
  sweep(path.join(ROOT, 'src', 'generated', 'validators'), false);
  sweep(path.join(ROOT, 'src', 'generated'), false);
  sweep(EDITOR_DIR, true);
  // A repository tool's generated directory (manifest v7: scripts/<tool>/generated/) holds generated files only.
  for (const tool of fs.readdirSync(path.join(ROOT, 'scripts'), { withFileTypes: true })) {
    if (tool.isDirectory()) sweep(path.join(ROOT, 'scripts', tool.name, 'generated'), false);
  }
  return { stale, written };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const { stale, written } = await generate({ check });
  if (check) {
    if (stale.length) {
      console.error(`Generated contract files are stale:\n  ${stale.join('\n  ')}\nRun: node scripts/contracts/generate.mjs`);
      process.exit(1);
    }
    console.log('Generated contract files are up to date.');
  } else {
    console.log(written.length ? `Updated:\n  ${written.join('\n  ')}` : 'Generated contract files are up to date.');
  }
}
