/**
 * Small CSS exercises. The check reads computed styles, so any CSS that gives the right result passes,
 * not only the sample answer.
 */
export type StyleReader = (selector: string, property: string) => string;
export type PracticeCheck = { label: string; hint: string; test: (read: StyleReader) => boolean };
export type Practice = {
  title: string;
  task: string;
  html: string;
  starter: string;
  solution: string;
  /** The element whose focus styles are checked. */
  focus?: string;
  checks: PracticeCheck[];
  limit: string;
};

const px = (value: string) => Number.parseFloat(value) || 0;
/** Browsers round outlines down to whole screen pixels, so 3px can read as 2.4px on a zoomed page. */
const screenPixel = (read: StyleReader) => px(read(":source", "screen-pixel")) || 1;
const seconds = (value: string) => value.split(",").reduce((sum, part) => sum + (Number.parseFloat(part) || 0), 0);

export const PRACTICES = {
  "grid-columns": {
    title: "Line up four cards",
    task: "Make two equal columns with a 12px gap between the cards.",
    html: '<ul class="cards"><li>Housing</li><li>Work and pay</li><li>Health</li><li>Travel</li></ul>',
    starter: ".cards {\n  display: block;\n}",
    solution: ".cards {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 12px;\n}",
    checks: [
      { label: "The list is a grid", hint: "Set `display` on `.cards`.", test: (read) => read(".cards", "display") === "grid" },
      { label: "There are two equal columns", hint: "Use `grid-template-columns` with two `1fr` tracks.", test: (read) => {
        const tracks = read(".cards", "grid-template-columns").split(" ").map(px).filter(Boolean);
        return tracks.length === 2 && Math.abs(tracks[0] - tracks[1]) < 1;
      } },
      { label: "The gap is 12px both ways", hint: "One `gap` value sets rows and columns.", test: (read) => px(read(".cards", "row-gap")) === 12 && px(read(".cards", "column-gap")) === 12 },
    ],
    limit: "The check reads three style values. It does not judge how the page looks or reads.",
  },
  "flex-wrap": {
    title: "Let a row of tags wrap",
    task: "Put the tags in a row with an 8px gap, and let them wrap so that nothing is cut off.",
    html: '<ul class="tags"><li>Free of charge</li><li>Wheelchair access</li><li>Evenings</li><li>Interpreters on request</li><li>Quiet space</li></ul>',
    starter: ".tags {\n  display: flex;\n}",
    solution: ".tags {\n  display: flex;\n  flex-wrap: wrap;\n  gap: 8px;\n}",
    checks: [
      { label: "The tags are in a flex row", hint: "Keep `display: flex` and the default row direction.", test: (read) => read(".tags", "display") === "flex" && read(".tags", "flex-direction") === "row" },
      { label: "The tags can wrap", hint: "Flex items stay on one line unless you set `flex-wrap`.", test: (read) => read(".tags", "flex-wrap") === "wrap" },
      { label: "The gap is 8px both ways", hint: "Use `gap`, so wrapped lines are spaced too.", test: (read) => px(read(".tags", "row-gap")) === 8 && px(read(".tags", "column-gap")) === 8 },
    ],
    limit: "The check reads style values. Zoom the page to 400% as well, and see that every tag is still readable.",
  },
  "visible-focus": {
    title: "Bring back a missing focus outline",
    task: "Someone removed the outline. Give the button a solid outline at least 3px wide, set apart from its edge, when it has focus.",
    html: '<button type="button">Book a place</button>',
    starter: "button:focus {\n  outline: none;\n}",
    solution: "button:focus-visible {\n  outline: 3px solid #1d4ed8;\n  outline-offset: 3px;\n}",
    focus: "button",
    checks: [
      { label: "The outline is solid", hint: "Remove `outline: none` and set a solid outline.", test: (read) => read("button", "outline-style") === "solid" },
      { label: "It is at least 3px wide", hint: "Thin outlines are easy to miss.", test: (read) => read("button", "outline-style") !== "none" && px(read("button", "outline-width")) + screenPixel(read) > 3 },
      { label: "It sits away from the edge", hint: "Use `outline-offset`.", test: (read) => px(read("button", "outline-offset")) >= 2 },
    ],
    limit: "The check cannot see whether the outline stands out from the colours around it. Look at it yourself, and compare the colours with the contrast checker.",
  },
  "less-motion": {
    title: "Respect a request for less motion",
    task: "Keep the slide for most people, and turn it off for anyone who asks their device for less motion. The notice must stay visible.",
    html: '<p class="notice">Your place is booked.</p>',
    starter: "@keyframes slide {\n  from { opacity: 0; transform: translateY(12px); }\n}\n\n.notice {\n  animation: slide 400ms ease-out;\n}",
    solution: "@keyframes slide {\n  from { opacity: 0; transform: translateY(12px); }\n}\n\n@media (prefers-reduced-motion: no-preference) {\n  .notice {\n    animation: slide 400ms ease-out;\n  }\n}",
    checks: [
      { label: "The CSS mentions the reduced motion setting", hint: "Use an `@media (prefers-reduced-motion: ...)` rule.", test: (read) => read(":source", "text").includes("prefers-reduced-motion") },
      { label: "The motion matches your own device setting", hint: "With less motion requested, the notice should have no animation. Otherwise it should slide.", test: (read) => {
        const moving = read(".notice", "animation-name") !== "none" && seconds(read(".notice", "animation-duration")) > 0.01;
        return moving !== (read(":source", "reduced") === "true");
      } },
      { label: "The notice is not hidden", hint: "Do not leave `opacity: 0` on the notice itself.", test: (read) => read(".notice", "display") !== "none" && read(".notice", "visibility") === "visible" && !/\.notice[^}]*opacity:\s*0\s*[;}]/.test(read(":source", "text")) },
    ],
    limit: "The check only sees the setting your device uses now. Change that setting and run it again to test the other side.",
  },
} satisfies Record<string, Practice>;

export type PracticeId = keyof typeof PRACTICES;
export const PRACTICE_IDS = Object.keys(PRACTICES) as [PracticeId, ...PracticeId[]];

/**
 * Browsers apply :focus only while the preview really has focus, which a check cannot rely on.
 * For the check, the focus rules are read as a class with the same weight. :focus-within is left alone.
 */
export const FOCUS_CLASS = "lab-focused";
export const showFocusStyles = (css: string) => css.replace(/:focus(?:-visible)?(?![\w-])/g, `.${FOCUS_CLASS}`);

export function runChecks(practice: Practice, read: StyleReader) {
  return practice.checks.map(({ label, hint, test }) => ({ label, hint, passed: test(read) }));
}

/**
 * The preview has no scripts and may not load anything, so a url() or @import in the CSS does nothing.
 * Visitors' CSS is added later as text, never as HTML.
 */
export function previewDocument(html: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>Exercise preview</title><style>body{margin:0;padding:16px;font:16px/1.5 system-ui,sans-serif;color:#1f2937;background:#fff}ul{list-style:none;margin:0;padding:0}li{padding:8px 12px;border:1px solid #6b7280;border-radius:8px;background:#eef2ff}button{padding:12px 18px;border:0;border-radius:8px;font:inherit;color:#fff;background:#1f2937}.notice{padding:12px;border:1px solid #6b7280;border-radius:8px;background:#ecfdf5}</style></head><body>${html}</body></html>`;
}
