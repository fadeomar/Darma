// Shared rules for reading a link check. A status code alone is not enough: parked domains return 200.
const PARKED_BODY = [/location\.href\s*=\s*["']\/lander["']/i, /forsale\.godaddy\.com/i, /sedoparking\.com/i, /parkingcrew\.net/i, /hugedomains\.com\/domain_profile/i];
const PARKED_HOST = /(^|\.)(forsale\.godaddy\.com|hugedomains\.com|dan\.com|sedo\.com|afternic\.com)$/i;
const TLS_ERROR = /CERT|TLS|SSL|ISSUER/i;

const comparable = (url) => url.replace(/^https?:\/\/(www\.)?/i, "").replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();

/** @param {{url: string, status: number | null, finalUrl?: string, body?: string, error?: string}} result */
export function classifyLink({ url, status, finalUrl, body = "", error = "" }) {
  // Timeouts, refused connections and server errors can be temporary. They never mean "gone".
  if (status === null) return TLS_ERROR.test(error) ? "insecure" : "unreachable";
  if (finalUrl && PARKED_HOST.test(new URL(finalUrl).hostname)) return "parked";
  if (status === 404 || status === 410) return "broken";
  if (status >= 500) return "unreachable";
  if (status >= 400) return "blocked";
  if (body.length < 5000 && PARKED_BODY.some((pattern) => pattern.test(body))) return "parked";
  return finalUrl && comparable(finalUrl) !== comparable(url) ? "redirected" : "ok";
}

/** Settled results are reused until they are old. Unsettled ones are always tried again. */
export function needsCheck(entry, url, now, maxAgeDays) {
  if (!entry || entry.url !== url) return true;
  if (["unreachable", "insecure"].includes(entry.result)) return true;
  return now - Date.parse(entry.checkedAt) > maxAgeDays * 86_400_000;
}
