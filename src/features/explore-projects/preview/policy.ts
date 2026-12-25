/**
 * What project code may do in a browser. docs/explore/project-manager.md
 * explains this policy to administrators; keep the two in step.
 */

/**
 * `allow-same-origin` must never be added here. Without it the frame has an
 * opaque origin, so it cannot read Darma's cookies, storage or DOM. Together
 * with allow-scripts it would cancel the sandbox out.
 *
 * Deliberately absent: allow-popups, allow-top-navigation, allow-downloads,
 * allow-modals. allow-forms is needed for submit events to fire at all; real
 * submissions are still stopped by `form-action 'none'`.
 */
export const PROJECT_SANDBOX = "allow-scripts allow-forms";

/** Hosts that may supply libraries. Everything else needs an uploaded copy. */
export const LIBRARY_HOSTS = [
  "cdnjs.cloudflare.com",
  "cdn.jsdelivr.net",
  "unpkg.com",
  "esm.sh",
  "code.jquery.com",
  "ajax.googleapis.com",
  "cdn.tailwindcss.com",
] as const;

const FONT_STYLE_HOST = "fonts.googleapis.com";
const FONT_FILE_HOST = "fonts.gstatic.com";

export const STYLE_HOSTS: readonly string[] = [...LIBRARY_HOSTS, FONT_STYLE_HOST];

/**
 * `contentBaseUrl` is the absolute URL of this project's own files. It is the
 * only Darma address the project may contact.
 */
export function buildProjectCsp(contentBaseUrl: string | null, { allowScripts = true } = {}): string {
  const own = contentBaseUrl ? ` ${contentBaseUrl}` : "";
  const libraries = LIBRARY_HOSTS.map((host) => `https://${host}`).join(" ");

  return [
    "default-src 'none'",
    allowScripts ? `script-src 'unsafe-inline' 'unsafe-eval' blob: ${libraries}${own}` : "script-src 'none'",
    `style-src 'unsafe-inline' ${libraries} https://${FONT_STYLE_HOST}${own}`,
    `font-src data: ${libraries} https://${FONT_FILE_HOST}${own}`,
    `img-src data: blob: https:${own}`,
    `media-src data: blob: https:${own}`,
    `connect-src data: blob: ${libraries}${own}`,
    "worker-src blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "form-action 'none'",
    contentBaseUrl ? `base-uri ${contentBaseUrl}` : "base-uri 'none'",
  ].join("; ");
}
