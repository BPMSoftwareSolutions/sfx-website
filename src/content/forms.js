// @ts-check
/**
 * Shared form contract. The server validates against these definitions and the views
 * render from them, so field names, limits and allowed options can never drift apart.
 *
 * Every form also carries two hidden fields:
 *   _token  – signed timestamp issued by the server (anti-bot time trap)
 *   website – honeypot; must be left empty (hidden from humans via CSS class "hp")
 */

export const teamSizes = ['1–10', '11–50', '51–200', '201–1,000', '1,000+'];

export const roles = ['Engineering', 'Product', 'Design', 'Leadership', 'Operations', 'Other'];

/** value -> label */
export const topics = /** @type {const} */ ({
  sales: 'Sales',
  partnerships: 'Partnerships',
  careers: 'Careers',
  press: 'Press',
  support: 'Support',
  other: 'Something else',
});

/**
 * @typedef {Object} FieldDef
 * @property {string} label
 * @property {boolean} [required]
 * @property {number} max                 maximum length in characters
 * @property {'text'|'email'|'select'|'textarea'|'checkbox'|'hidden'} type
 * @property {readonly string[]} [options] allowed values for selects
 */

/** @type {Record<'getStarted'|'contact', Record<string, FieldDef>>} */
export const forms = {
  getStarted: {
    name: { label: 'Full name', type: 'text', required: true, max: 100 },
    email: { label: 'Work email', type: 'email', required: true, max: 254 },
    company: { label: 'Company', type: 'text', max: 120 },
    role: { label: 'Your role', type: 'select', options: roles, max: 40 },
    teamSize: { label: 'Team size', type: 'select', options: teamSizes, max: 20 },
    useCase: { label: 'What would you hand to an agent first?', type: 'textarea', max: 2000 },
    updates: { label: 'Send me occasional product updates', type: 'checkbox', max: 3 },
  },
  contact: {
    name: { label: 'Full name', type: 'text', required: true, max: 100 },
    email: { label: 'Work email', type: 'email', required: true, max: 254 },
    company: { label: 'Company', type: 'text', required: true, max: 120 },
    topic: { label: 'Topic', type: 'select', required: true, options: Object.keys(topics), max: 20 },
    teamSize: { label: 'Team size', type: 'select', options: teamSizes, max: 20 },
    role: { label: 'Role you are applying for', type: 'hidden', max: 80 },
    message: { label: 'How can we help?', type: 'textarea', required: true, max: 5000 },
  },
};

/**
 * Context passed to form views as `ctx.form`.
 * @typedef {Object} FormState
 * @property {Record<string, string>} values   submitted (or prefilled) values, always strings
 * @property {Record<string, string>} errors   field name -> human-readable error message
 * @property {string} token                    value for the hidden `_token` input
 * @property {{kind: 'error'|'info', text: string} | null} notice  form-level message
 */
