// @ts-check
/**
 * HTTP Basic authentication helpers for the admin area.
 */
import crypto from 'node:crypto';

/**
 * @param {string | undefined} header  Authorization header value
 * @returns {{user: string, password: string} | null}
 */
export function parseBasicAuth(header) {
  if (!header) return null;
  const m = /^Basic\s+([A-Za-z0-9+/=._~-]+)\s*$/i.exec(header);
  if (!m) return null;
  let decoded;
  try {
    decoded = Buffer.from(m[1], 'base64').toString('utf8');
  } catch {
    return null;
  }
  const i = decoded.indexOf(':');
  if (i < 0) return null;
  return { user: decoded.slice(0, i), password: decoded.slice(i + 1) };
}

/**
 * Constant-time string comparison (hashing first equalizes lengths).
 * @param {string} a
 * @param {string} b
 */
export function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * @param {{user: string, password: string} | null} creds
 * @param {string} expectedUser
 * @param {string} expectedPassword
 */
export function checkCredentials(creds, expectedUser, expectedPassword) {
  if (!creds) return false;
  // Evaluate both comparisons so timing doesn't reveal which one failed.
  const userOk = safeEqual(creds.user, expectedUser);
  const passOk = safeEqual(creds.password, expectedPassword);
  return userOk && passOk;
}
