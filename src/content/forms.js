// @ts-check
/**
 * Lead-form COPY and PRESENTATION.
 *
 * Constraints (which fields exist, required, lengths, option values) are NOT declared here: they come
 * from the JSON Schema contracts in contracts/lead-form/ through the generated bundle
 * (src/generated/lead-forms.js). This module adds what a person reads: labels, which control renders a
 * field, CSV column names and validation messages. `forms` merges the two and fails loudly at load if
 * they disagree, so presentation can never describe a field the contract doesn't have.
 *
 * Every form also carries two anti-abuse fields that are not part of any lead-form contract:
 *   _token  – signed timestamp issued by the server (anti-bot time trap)
 *   website – honeypot; must be left empty (hidden from humans via CSS class "hp")
 */
import { schemas } from '../generated/lead-forms.js';

/** Topic option labels (the values are the contact contract's `topic` enum). */
export const topics = /** @type {const} */ ({
  sales: 'Sales',
  partnerships: 'Partnerships',
  careers: 'Careers',
  press: 'Press',
  support: 'Support',
  other: 'Something else',
});

/** Display name of each lead form (admin filters, lead type labels). */
export const formLabels = /** @type {Record<string, string>} */ ({
  getStarted: 'Early access',
  contact: 'Contact',
});

/**
 * @typedef {'text'|'email'|'select'|'textarea'|'checkbox'|'hidden'} Control
 * @typedef {{control: Control, label: string, column: string, optionLabels?: Record<string, string>}} Presentation
 */

/** How each contract field is presented, in render order. `column` is the CSV header. */
const presentation = /** @type {Record<string, Record<string, Presentation>>} */ ({
  getStarted: {
    name: { control: 'text', label: 'Full name', column: 'Name' },
    email: { control: 'email', label: 'Work email', column: 'Email' },
    company: { control: 'text', label: 'Company', column: 'Company' },
    role: { control: 'select', label: 'Your role', column: 'Role' },
    teamSize: { control: 'select', label: 'Team size', column: 'Team size' },
    useCase: { control: 'textarea', label: 'What would you hand to an agent first?', column: 'First agent task' },
    updates: { control: 'checkbox', label: 'Send me occasional product updates', column: 'Product updates' },
  },
  contact: {
    name: { control: 'text', label: 'Full name', column: 'Name' },
    email: { control: 'email', label: 'Work email', column: 'Email' },
    company: { control: 'text', label: 'Company', column: 'Company' },
    topic: { control: 'select', label: 'Topic', column: 'Topic', optionLabels: topics },
    teamSize: { control: 'select', label: 'Team size', column: 'Team size' },
    position: { control: 'hidden', label: 'Role you are applying for', column: 'Applying for' },
    message: { control: 'textarea', label: 'How can we help?', column: 'Message' },
  },
});

/**
 * Validation messages (copy). Lookup order: field + keyword, then keyword, then fallback.
 * Keywords are JSON Schema keywords reported by the generated validators.
 * Placeholders: {label} (field label), {limit} (formatted number from the schema).
 */
export const validationMessages = {
  fields: /** @type {Record<string, Record<string, string>>} */ ({
    name: { required: 'Enter your full name.' },
    email: {
      required: 'Enter your work email address.',
      minLength: 'Enter a valid email address, like name@company.com.',
      pattern: 'Enter a valid email address, like name@company.com.',
    },
    company: { required: 'Enter your company name.' },
    topic: { required: 'Choose a topic.' },
    message: { required: 'Tell us how we can help.' },
  }),
  keywords: /** @type {Record<string, string>} */ ({
    required: '{label} is required.',
    minLength: '{label} is required.',
    maxLength: '{label} must be {limit} characters or fewer.',
    enum: 'Choose one of the listed options.',
    const: 'Choose one of the listed options.',
    pattern: '{label} isn’t in the expected format.',
  }),
  fallback: 'Check {label}.',
};

/**
 * A field as views and the form pipeline see it: contract constraints + presentation.
 * @typedef {Object} FieldDef
 * @property {string} label
 * @property {Control} type                 control that renders the field
 * @property {boolean} required
 * @property {number} [max]                 maximum length in characters (code points)
 * @property {readonly string[]} [options]  allowed values (selects)
 * @property {string} column                CSV header
 */

/** @param {string} id @returns {Record<string, FieldDef>} */
function deriveForm(id) {
  const fields = /** @type {any} */ (schemas)[id]?.$defs?.fields;
  const pres = presentation[id];
  if (!fields || !pres) throw new Error(`lead form "${id}": no ${fields ? 'presentation in src/content/forms.js' : 'contract in contracts/lead-form'}`);
  const contractNames = Object.keys(fields.properties).sort();
  const presentedNames = Object.keys(pres).sort();
  if (contractNames.join() !== presentedNames.join()) {
    throw new Error(`lead form "${id}": presentation fields [${presentedNames}] differ from contract fields [${contractNames}]`);
  }
  /** @type {Record<string, FieldDef>} */
  const out = {};
  for (const [name, p] of Object.entries(pres)) {
    const s = fields.properties[name];
    /** @type {FieldDef} */
    const def = { label: p.label, type: p.control, required: (fields.required ?? []).includes(name), column: p.column };
    if (typeof s.maxLength === 'number') def.max = s.maxLength;
    if (Array.isArray(s.enum)) def.options = s.enum;
    if (p.control === 'select' && !def.options) throw new Error(`lead form "${id}": select "${name}" needs an enum in its contract`);
    if (p.control === 'checkbox' && s.const !== 'yes') throw new Error(`lead form "${id}": checkbox "${name}" needs const "yes" in its contract`);
    if (p.optionLabels && Object.keys(p.optionLabels).sort().join() !== [...(def.options ?? [])].sort().join()) {
      throw new Error(`lead form "${id}": option labels for "${name}" don't match the contract's enum`);
    }
    out[name] = def;
  }
  return out;
}

/** Field definitions per lead form id. The set of forms is the set of contracts. */
export const forms = /** @type {Record<string, Record<string, FieldDef>>} */ (Object.fromEntries(Object.keys(schemas).map((id) => [id, deriveForm(id)])));

/** Lead form ids (= lead types = storage partitions), derived from contracts/lead-form. */
export const formIds = Object.freeze(Object.keys(forms));

for (const id of formIds) if (!formLabels[id]) throw new Error(`lead form "${id}": add a display name to formLabels`);

/**
 * User-facing message for one validation issue.
 * @param {string} name @param {FieldDef} def @param {{keyword: string, params?: Record<string, unknown>}} issue
 */
export function validationMessage(name, def, issue) {
  const template = validationMessages.fields[name]?.[issue.keyword] ?? validationMessages.keywords[issue.keyword] ?? validationMessages.fallback;
  const limit = typeof issue.params?.limit === 'number' ? issue.params.limit.toLocaleString('en-US') : '';
  return template.replaceAll('{label}', def.label).replaceAll('{limit}', limit);
}

/**
 * Context passed to form views as `ctx.form`.
 * @typedef {Object} FormState
 * @property {Record<string, string>} values   submitted (or prefilled) values, always strings
 * @property {Record<string, string>} errors   field name -> human-readable error message
 * @property {string} token                    value for the hidden `_token` input
 * @property {{kind: 'error'|'info', text: string} | null} notice  form-level message
 */
