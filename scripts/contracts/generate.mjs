// @ts-check
/**
 * Contract generator. Everything it writes is derived, never hand-edited:
 *
 *   contracts/generated/<name>.json        enum schemas emitted from sources of truth (manifest "enums"),
 *                                          so cross-references are plain $refs instead of hand-written checks
 *   src/generated/validators/<name>.js     dependency-free ESM validators compiled from schemas
 *                                          (manifest "validators") for runtime use
 *   design tokens (manifest "tokens")      the :root region of a stylesheet (between the
 *                                          @generated tokens:start/end markers) and src/generated/tokens.js
 *
 * Usage:
 *   node scripts/contracts/generate.mjs           write generated files
 *   node scripts/contracts/generate.mjs --check   exit 1 if any generated file is stale (CI)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import standaloneImport from 'ajv/dist/standalone/index.js';
import { ROOT, DRAFT, ID_BASE, GENERATED_BANNER, GENERATED_SCHEMA_DIR, createAjv, loadManifest, loadSource, rel } from './lib.mjs';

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
};

/** @param {string} code */
function inlineHelpers(code) {
  let out = code.replace(/require\("([^"]+)"\)\.default/g, (match, mod) => {
    const helper = INLINE_HELPERS[/** @type {keyof typeof INLINE_HELPERS} */ (mod)];
    if (!helper) throw new Error(`Generated validator needs runtime helper "${mod}". Add it to INLINE_HELPERS or avoid the keyword that needs it.`);
    return `(${helper})`;
  });
  if (/\brequire\(|^\s*import\s/m.test(out)) throw new Error('Generated validator still imports something; runtime validators must be dependency-free.');
  return out;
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
    if (!values.length || values.some((v) => typeof v !== 'string')) throw new Error(`${entry.name}: enum values must be a non-empty list of strings`);
    if (new Set(values).size !== values.length) throw new Error(`${entry.name}: duplicate values in source`);
    const schema = {
      $schema: DRAFT,
      $id: `${ID_BASE}generated/${entry.name}.json`,
      $comment: GENERATED_BANNER,
      ...(entry.description ? { description: entry.description } : {}),
      type: 'string',
      enum: values,
    };
    files.set(path.join(GENERATED_SCHEMA_DIR, `${entry.name}.json`), `${JSON.stringify(schema, null, 2)}\n`);
  }

  // Dispatch schemas: `discriminator` value -> that file's subschema, one if/then branch per schema
  // file in a directory. Replaces hand-written per-type branch lists (e.g. lead `type` -> form fields).
  for (const d of manifest.dispatches ?? []) {
    const dir = path.join(ROOT, d.from.dir);
    const branches = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith(d.from.suffix))
      .sort()
      .map((f) => {
        const value = f.slice(0, f.length - d.from.suffix.length);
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

  // Design tokens: one data file -> the :root region of a hand-authored stylesheet + JS constants.
  for (const t of manifest.tokens ?? []) {
    const { cssPath, css, jsPath, js } = buildTokens(t);
    files.set(cssPath, css);
    files.set(jsPath, js);
  }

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

  // Write generated schemas to disk before compiling validators (the Ajv instance loads schemas from disk).
  return { manifest, files };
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
  return { cssPath, css, jsPath: path.join(ROOT, t.js), js };
}

/** @param {import('./lib.mjs').Manifest} manifest */
function buildValidators(manifest) {
  /** @type {Map<string, string>} */
  const files = new Map();
  const bundles = manifest.bundles ?? [];
  if (!manifest.validators.length && !bundles.length) return files;
  const ajv = createAjv({ code: { source: true, esm: true, lines: true } });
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
        if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) throw new Error(`bundle ${b.out}: "${f}" must have an identifier-like base name`);
        const schema = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (!ajv.getSchema(schema.$id)) throw new Error(`bundle ${b.out}: unknown schema ${schema.$id}`);
        return { name, schema };
      });
    if (!entries.length) throw new Error(`bundle ${b.out}: no schemas in ${b.from.dir}`);
    const exportsMap = Object.fromEntries(entries.map((e) => [`validate_${e.name}`, e.schema.$id]));
    let code = inlineHelpers(standaloneCode(ajv, exportsMap));
    if (!code.endsWith('\n')) code += '\n';
    code += `\n/** Schema documents by name (base name of the file in ${b.from.dir}). */\n`;
    code += `export const schemas = ${JSON.stringify(Object.fromEntries(entries.map((e) => [e.name, e.schema])), null, 2)};\n`;
    code += `\n/** Compiled validators by name. */\n`;
    code += `export const validators = { ${entries.map((e) => `${JSON.stringify(e.name)}: validate_${e.name}`).join(', ')} };\n`;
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
  const { manifest, files } = await buildGenerated();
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
  ]);
  for (const dir of [GENERATED_SCHEMA_DIR, path.join(ROOT, 'src', 'generated', 'validators'), path.join(ROOT, 'src', 'generated')]) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      const file = path.join(dir, f);
      if (expected.has(file) || fs.statSync(file).isDirectory()) continue;
      stale.push(`${rel(file)} (orphaned)`);
      if (!opts.check) {
        fs.rmSync(file);
        written.push(`${rel(file)} (removed)`);
      }
    }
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
