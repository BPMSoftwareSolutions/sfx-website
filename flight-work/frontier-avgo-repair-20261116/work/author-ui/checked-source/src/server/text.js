// @ts-check

/**
 * Fill `{name}` placeholders in a copy template (copy lives in src/content/messages.json).
 * Unknown placeholders are left as-is. The result is plain text: callers escape it for HTML.
 * @param {string} template
 * @param {Record<string, string | number>} vars
 */
export function fill(template, vars) {
  return template.replace(/\{([A-Za-z]+)\}/g, (match, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : match));
}
