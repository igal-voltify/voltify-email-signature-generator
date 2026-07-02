export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function normalizeBaseUrl(url: string): string {
  return url.replace(/\/+$/, "");
}

export type EmailImageBaseStatus =
  | { ok: true }
  | { ok: false; reason: "missing" | "not_https" | "local_or_private" };

/**
 * Gmail and other clients fetch img src URLs from the public internet.
 * localhost, LAN IPs, or missing hosts break after send.
 */
export function checkEmailImageBaseUrl(base: string): EmailImageBaseStatus {
  const t = base.trim();
  if (!t) return { ok: false, reason: "missing" };
  if (!/^https:\/\//i.test(t)) return { ok: false, reason: "not_https" };
  const h = t.toLowerCase();
  if (
    h.includes("localhost") ||
    h.includes("127.0.0.1") ||
    /^https:\/\/10\./.test(h) ||
    /^https:\/\/192\.168\./.test(h) ||
    /^https:\/\/172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return { ok: false, reason: "local_or_private" };
  }
  return { ok: true };
}
