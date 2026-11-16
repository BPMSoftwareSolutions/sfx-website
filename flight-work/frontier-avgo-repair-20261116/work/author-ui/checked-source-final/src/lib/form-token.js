// @ts-check
/**
 * Signed form tokens: "<issuedAtMs>.<hmac>". They carry no session state; they prove the
 * form was rendered by this site (shared FORM_SECRET across instances) and let us reject
 * submissions that arrive implausibly fast (bots) or long after rendering.
 * Lifetime and allowed clock skew are injected from the HTTP policy (`formTokens`); there are no
 * defaults in code.
 */
import crypto from 'node:crypto';

/** @typedef {{ok: true, reason?: undefined} | {ok: false, reason: 'missing'|'invalid'|'expired'|'too-fast'}} TokenCheck */

/**
 * @param {{secret: string, minSeconds: number, maxAgeSeconds: number, maxClockSkewSeconds: number, now?: () => number}} opts
 */
export function createFormTokens({ secret, minSeconds, maxAgeSeconds, maxClockSkewSeconds, now = Date.now }) {
  /** @param {string} formId @param {string} issuedAt */
  const sign = (formId, issuedAt) =>
    crypto.createHmac('sha256', secret).update(`sfx-form.v1|${formId}|${issuedAt}`).digest('base64url');

  return {
    /** @param {string} formId */
    issue(formId) {
      const issuedAt = String(now());
      return `${issuedAt}.${sign(formId, issuedAt)}`;
    },

    /**
     * @param {string} token
     * @param {string} formId
     * @returns {TokenCheck}
     */
    verify(token, formId) {
      if (!token) return { ok: false, reason: 'missing' };
      const m = /^(\d{10,16})\.([A-Za-z0-9_-]{43})$/.exec(token);
      if (!m) return { ok: false, reason: 'invalid' };
      const expected = Buffer.from(sign(formId, m[1]));
      const actual = Buffer.from(m[2]);
      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        return { ok: false, reason: 'invalid' };
      }
      const age = now() - Number(m[1]);
      if (age < -maxClockSkewSeconds * 1000) return { ok: false, reason: 'invalid' }; // issued in the future
      if (age > maxAgeSeconds * 1000) return { ok: false, reason: 'expired' };
      if (age < minSeconds * 1000) return { ok: false, reason: 'too-fast' };
      return { ok: true };
    },
  };
}
