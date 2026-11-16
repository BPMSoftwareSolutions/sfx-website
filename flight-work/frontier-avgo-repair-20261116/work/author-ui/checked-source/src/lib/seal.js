// @ts-check
/**
 * Sealing (Ring 0): authenticated encryption of a small JSON value with AES-256-GCM, for state the browser
 * holds but must neither read nor alter (the admin session, contracts/identity/session.schema.json).
 *
 * Format: `v1.<kid>.<iv>.<ciphertext>.<tag>`, every part base64url, so it fits a cookie value unescaped.
 * `kid` names the key (the first 8 characters of the base64url SHA-256 of the key bytes). The version and
 * kid are bound into the authentication tag as additional data, so neither can be swapped.
 *
 * Keys are given in order: the first seals, every one unseals. A value sealed with a previous key unseals
 * with `current: false`, so the caller can reseal it with the current key during a rotation.
 *
 * Unsealing proves the value came from this server, nothing more: the caller still validates the payload
 * against its contract. Policy-free: keys are injected (lib never reaches src/policy/).
 */
import crypto from 'node:crypto';

const VERSION = 'v1';
const IV_BYTES = 12;

/**
 * @typedef {{ok: true, value: unknown, current: boolean} | {ok: false, reason: 'malformed'|'unknown-key'|'tampered'}} Unsealed
 */

/**
 * @param {{keys: string[]}} opts  base64 keys of 32 bytes each; the first seals
 */
export function createSealer({ keys }) {
  if (!keys.length) throw new Error('createSealer: at least one key is required');
  const ring = keys.map((k, i) => {
    const bytes = Buffer.from(k, 'base64');
    if (bytes.length !== 32) throw new Error(`createSealer: key ${i + 1} is not 32 bytes of base64`);
    return { kid: crypto.createHash('sha256').update(bytes).digest('base64url').slice(0, 8), bytes, current: i === 0 };
  });
  const byKid = new Map(ring.map((k) => [k.kid, k]));

  return {
    /** @param {unknown} value JSON-serializable @returns {string} */
    seal(value) {
      const key = ring[0];
      const iv = crypto.randomBytes(IV_BYTES);
      const cipher = crypto.createCipheriv('aes-256-gcm', key.bytes, iv);
      cipher.setAAD(Buffer.from(`${VERSION}.${key.kid}`));
      const ct = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
      return [VERSION, key.kid, iv.toString('base64url'), ct.toString('base64url'), cipher.getAuthTag().toString('base64url')].join('.');
    },

    /** @param {string} sealed @returns {Unsealed} */
    unseal(sealed) {
      const parts = typeof sealed === 'string' ? sealed.split('.') : [];
      if (parts.length !== 5 || parts[0] !== VERSION || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p))) return { ok: false, reason: 'malformed' };
      const [, kid, iv, ct, tag] = parts;
      const key = byKid.get(kid);
      if (!key) return { ok: false, reason: 'unknown-key' };
      try {
        const decipher = crypto.createDecipheriv('aes-256-gcm', key.bytes, Buffer.from(iv, 'base64url'));
        decipher.setAAD(Buffer.from(`${VERSION}.${kid}`));
        decipher.setAuthTag(Buffer.from(tag, 'base64url'));
        const text = Buffer.concat([decipher.update(Buffer.from(ct, 'base64url')), decipher.final()]).toString('utf8');
        return { ok: true, value: JSON.parse(text), current: key.current };
      } catch {
        return { ok: false, reason: 'tampered' };
      }
    },
  };
}

/** @typedef {ReturnType<typeof createSealer>} Sealer */
