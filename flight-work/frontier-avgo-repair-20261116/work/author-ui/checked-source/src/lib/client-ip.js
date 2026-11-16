// @ts-check
/**
 * Client IP resolution behind reverse proxies.
 *
 * Each trusted proxy appends the address it saw to X-Forwarded-For, so the client is the
 * entry `hops` positions from the right. Azure App Service's front end appends "ip:port",
 * so ports are stripped (including the bracketed IPv6 form "[::1]:443").
 */

/**
 * @param {string} value
 */
export function stripPort(value) {
  const v = value.trim();
  if (!v) return '';
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(v);
  if (bracketed) return bracketed[1];
  // IPv4 with port: exactly one colon.
  const ipv4 = /^(\d{1,3}(?:\.\d{1,3}){3}):\d+$/.exec(v);
  if (ipv4) return ipv4[1];
  // IPv4-mapped IPv6 from the socket, e.g. ::ffff:127.0.0.1
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(v);
  if (mapped) return mapped[1];
  return v;
}

/**
 * @param {import('node:http').IncomingMessage} req
 * @param {number} trustProxyHops  number of trusted proxies in front of the app (0 = use the socket)
 */
export function clientIp(req, trustProxyHops) {
  if (trustProxyHops > 0) {
    const header = req.headers['x-forwarded-for'];
    const value = Array.isArray(header) ? header.join(',') : header;
    if (value) {
      const parts = value.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length) {
        const index = Math.max(0, parts.length - trustProxyHops);
        const ip = stripPort(parts[index]);
        if (ip) return ip;
      }
    }
  }
  return stripPort(req.socket.remoteAddress ?? '') || 'unknown';
}
