/** Works out technologies from which parts of a project hold code. */
export function detectTechnologies(source: { html?: string | null; css?: string | null; js?: string | null }): string[] {
  const html = source.html ?? "";
  return [
    html.trim() ? "HTML" : "",
    source.css?.trim() || /<style|rel=["']?stylesheet/i.test(html) ? "CSS" : "",
    source.js?.trim() || /<script/i.test(html) ? "JavaScript" : "",
  ].filter(Boolean);
}
