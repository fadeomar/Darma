/** What the person has allowed the preview to do. Both start off. */
export type PreviewPermissions = {
  scripts: boolean;
  /** Images, styles, fonts, media and (with scripts on) script files from https addresses. */
  web: boolean;
};

export const SAFE_PREVIEW: PreviewPermissions = { scripts: false, web: false };

/**
 * Never add allow-same-origin: it would give the page Darma's origin.
 * allow-forms only lets a page's own submit handlers run. The policy below still
 * blocks sending the form anywhere.
 */
export function previewSandbox({ scripts }: PreviewPermissions) {
  return scripts ? "allow-scripts allow-forms" : "";
}

export function previewPolicy({ scripts, web }: PreviewPermissions) {
  const https = web ? " https:" : "";
  return [
    "default-src 'none'",
    `style-src 'unsafe-inline' data:${https}`,
    `img-src data: blob:${https}`,
    `font-src data:${https}`,
    `media-src data: blob:${https}`,
    `script-src ${scripts ? `'unsafe-inline' 'unsafe-eval' data: blob:${https}` : "'none'"}`,
    "connect-src 'none'",
    // Also stops links and scripts from taking the preview to another address.
    "frame-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
  ].join("; ");
}

const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/**
 * Wraps the source in an outer frame that carries the restrictions.
 *
 * The inner frame inherits the outer frame's content security policy, so the
 * source needs no edits: doctype, head and body reach the browser as written.
 * The base address keeps "#section" links inside the page, and stops relative
 * addresses from pointing at Darma. It comes before the policy, which would block it.
 */
export function buildPreviewDocument(source: string, permissions: PreviewPermissions) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><base href="about:srcdoc">` +
    `<meta http-equiv="Content-Security-Policy" content="${escapeAttribute(previewPolicy(permissions))}">` +
    `<meta name="referrer" content="no-referrer"><title>HTML preview</title>` +
    `<style>html,body{margin:0;height:100%;overflow:hidden}iframe{display:block;width:100%;height:100%;border:0;background:#fff}</style></head>` +
    `<body><iframe title="Your page" referrerpolicy="no-referrer" sandbox="${previewSandbox(permissions)}" srcdoc="${escapeAttribute(source)}"></iframe></body></html>`;
}
