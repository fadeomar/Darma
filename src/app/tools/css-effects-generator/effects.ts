/**
 * Each effect turns a few checked values into CSS.
 * Numbers are clamped and colours must be hex, so nothing a visitor types can add other CSS to the page.
 */
export type EffectId = "border" | "box" | "circle" | "transition" | "text" | "mesh" | "noise" | "wave";
export type NumberControl = { type: "number"; key: string; label: string; min: number; max: number; step?: number; unit?: string; initial: number };
export type ColorControl = { type: "color"; key: string; label: string; initial: string };
export type ChoiceControl = { type: "choice"; key: string; label: string; options: [value: string, label: string][]; initial: string };
export type Control = NumberControl | ColorControl | ChoiceControl;
export type Values = Record<string, number | string>;
export type Effect = {
  id: EffectId;
  label: string;
  summary: string;
  controls: Control[];
  /** Selector-free pieces, so the preview and the copied code share one source. */
  css: (value: Values, selector: string) => string;
  html: (className: string) => string;
  sample: string;
  tip: string;
};

const n = (key: string, label: string, min: number, max: number, initial: number, unit = "px", step = 1): NumberControl => ({ type: "number", key, label, min, max, initial, unit, step });
const c = (key: string, label: string, initial: string): ColorControl => ({ type: "color", key, label, initial });
const o = (key: string, label: string, initial: string, options: [string, string][]): ChoiceControl => ({ type: "choice", key, label, initial, options });

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const round = (value: number) => Number(value.toFixed(3));

export function hexToRgb(hex: string) {
  const full = hex.length === 4 ? [...hex.slice(1)].map((digit) => digit + digit).join("") : hex.slice(1);
  return [0, 2, 4].map((index) => Number.parseInt(full.slice(index, index + 2), 16));
}
const alpha = (hex: string, percent: number) => `rgb(${hexToRgb(hex).join(" ")} / ${round(percent)}%)`;
const rule = (selector: string, lines: (string | false)[]) => `${selector} {\n${lines.filter(Boolean).map((line) => `  ${line}`).join("\n")}\n}`;
/** Only characters that matter inside url("...") are escaped, to keep the copied CSS readable. */
const svgUrl = (svg: string) => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/%/g, "%25").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E")}")`;

export const EFFECTS: Effect[] = [
  {
    id: "border", label: "Border", summary: "Solid, dashed, dotted, double or gradient borders.", sample: "Library opening hours",
    controls: [
      o("style", "Style", "solid", [["solid", "Solid"], ["dashed", "Dashed"], ["dotted", "Dotted"], ["double", "Double"], ["gradient", "Gradient"]]),
      n("width", "Width", 1, 20, 4), n("radius", "Corner radius", 0, 60, 16), n("padding", "Padding", 0, 60, 24),
      c("color", "Border colour", "#1d4ed8"), c("second", "Second colour (gradient)", "#be185d"), c("fill", "Background", "#ffffff"), c("text", "Text", "#111827"),
    ],
    css: (v, s) => rule(s, [
      "box-sizing: border-box;", `padding: ${v.padding}px;`,
      v.style === "gradient" ? `border: ${v.width}px solid transparent;` : `border: ${v.width}px ${v.style} ${v.color};`,
      `border-radius: ${v.radius}px;`,
      v.style === "gradient" ? `background: linear-gradient(${v.fill}, ${v.fill}) padding-box, linear-gradient(135deg, ${v.color}, ${v.second}) border-box;` : `background: ${v.fill};`,
      `color: ${v.text};`,
    ]),
    html: (name) => `<div class="${name}">Library opening hours</div>`,
    tip: "A double border needs a width of at least 3px before you can see two lines.",
  },
  {
    id: "box", label: "Box", summary: "Padding, border, corners and shadow together.", sample: "Your booking is confirmed. Bring your reference number.",
    controls: [
      n("width", "Maximum width", 120, 480, 320), n("padding", "Padding", 0, 60, 24), n("border", "Border width", 0, 12, 1), n("radius", "Corner radius", 0, 60, 12),
      n("y", "Shadow offset", 0, 60, 12), n("blur", "Shadow blur", 0, 100, 32), n("strength", "Shadow strength", 0, 60, 18, "%"),
      c("fill", "Background", "#ffffff"), c("line", "Border colour", "#6b7280"), c("text", "Text", "#111827"),
    ],
    css: (v, s) => rule(s, [
      "box-sizing: border-box;", `max-width: ${v.width}px;`, `padding: ${v.padding}px;`, `border: ${v.border}px solid ${v.line};`, `border-radius: ${v.radius}px;`,
      `background: ${v.fill};`, `color: ${v.text};`, `box-shadow: 0 ${v.y}px ${v.blur}px ${alpha("#000000", Number(v.strength))};`,
    ]),
    html: (name) => `<div class="${name}">Your booking is confirmed.</div>`,
    tip: "Keep a border as well as a shadow. Browsers remove shadows when someone uses forced colours.",
  },
  {
    id: "circle", label: "Circle", summary: "A true circle for a number, initial or picture.", sample: "24",
    controls: [n("size", "Size", 40, 240, 128), n("border", "Border width", 0, 20, 4), n("font", "Text size", 12, 72, 36), c("fill", "Background", "#1d4ed8"), c("line", "Border colour", "#111827"), c("text", "Text", "#ffffff")],
    css: (v, s) => rule(s, [
      "box-sizing: border-box;", "display: grid;", "place-items: center;", `width: ${v.size}px;`, "aspect-ratio: 1;", `border: ${v.border}px solid ${v.line};`, "border-radius: 50%;",
      `background: ${v.fill};`, `color: ${v.text};`, `font-size: ${v.font}px;`, "object-fit: cover;",
    ]),
    html: (name) => `<div class="${name}">24</div>`,
    tip: "The same rule works on an image. object-fit: cover crops a picture that is not square instead of squashing it.",
  },
  {
    id: "transition", label: "Transition", summary: "A smooth change on pointing and on keyboard focus.", sample: "Point at me, or press Tab",
    controls: [
      o("change", "What changes", "lift", [["lift", "Lift"], ["grow", "Grow"], ["colour", "Colour"], ["fade", "Fade"]]),
      n("duration", "Duration", 0, 2000, 200, "ms", 10), n("delay", "Delay", 0, 1000, 0, "ms", 10),
      o("easing", "Easing", "ease-out", [["ease-out", "Ease out"], ["ease-in-out", "Ease in and out"], ["linear", "Linear"], ["cubic-bezier(0.34, 1.56, 0.64, 1)", "Overshoot"]]),
      c("fill", "Background", "#1d4ed8"), c("active", "Colour when active", "#166534"), c("text", "Text", "#ffffff"),
    ],
    css: (v, s) => {
      const [property, after] = { lift: ["transform", "transform: translateY(-6px);"], grow: ["transform", "transform: scale(1.08);"], colour: ["background-color", `background-color: ${v.active};`], fade: ["opacity", "opacity: 0.75;"] }[String(v.change)] ?? ["transform", "transform: none;"];
      const moving = `transition: ${property} ${v.duration}ms ${v.easing} ${v.delay}ms;`;
      return [
        rule(s, ["padding: 14px 22px;", "border: 2px solid transparent;", "border-radius: 10px;", `background-color: ${v.fill};`, `color: ${v.text};`, "font: inherit;", "cursor: pointer;", moving]),
        rule(`${s}:hover,\n${s}:focus-visible`, [after]),
        rule(`${s}:focus-visible`, [`outline: 3px solid ${v.active};`, "outline-offset: 3px;"]),
        `@media (prefers-reduced-motion: reduce) {\n  ${s} {\n    transition-duration: 0.01ms;\n    transition-delay: 0ms;\n  }\n}`,
      ].join("\n\n");
    },
    html: (name) => `<button type="button" class="${name}">Book a place</button>`,
    tip: "Never put information only in the hover state. People using touch may not see it.",
  },
  {
    id: "text", label: "Text", summary: "Shadow, outline, gradient, glow and raised lettering.", sample: "Summer reading",
    controls: [
      o("style", "Style", "shadow", [["shadow", "Shadow"], ["outline", "Outline"], ["gradient", "Gradient"], ["glow", "Glow"], ["raised", "Raised"]]),
      n("size", "Text size", 24, 96, 56), n("weight", "Weight", 100, 900, 800, "", 100), n("spacing", "Letter spacing", -4, 20, 0), n("depth", "Depth or blur", 0, 24, 6),
      c("color", "Main colour", "#1d4ed8"), c("second", "Second colour", "#be185d"),
    ],
    css: (v, s) => {
      const depth = Number(v.depth);
      const base = [`font-size: ${v.size}px;`, `font-weight: ${v.weight};`, `letter-spacing: ${v.spacing}px;`, "line-height: 1.15;", `color: ${v.color};`];
      if (v.style === "gradient") return `${rule(s, base)}\n\n@supports (background-clip: text) or (-webkit-background-clip: text) {\n  ${s} {\n    background: linear-gradient(90deg, ${v.color}, ${v.second});\n    -webkit-background-clip: text;\n    background-clip: text;\n    color: transparent;\n  }\n}\n\n@media (forced-colors: active) {\n  ${s} {\n    background: none;\n    color: CanvasText;\n  }\n}`;
      const extra = {
        shadow: `text-shadow: ${round(depth / 2)}px ${round(depth / 2)}px ${depth}px ${alpha(String(v.second), 60)};`,
        outline: `-webkit-text-stroke: ${round(Math.max(1, depth / 4))}px ${v.second};`,
        glow: `text-shadow: 0 0 ${depth}px ${v.second}, 0 0 ${depth * 3}px ${v.second};`,
        raised: depth ? `text-shadow: ${Array.from({ length: Math.min(12, Math.ceil(depth / 2)) }, (_, index) => `${index + 1}px ${index + 1}px 0 ${v.second}`).join(", ")};` : "text-shadow: none;",
      }[String(v.style)] ?? "";
      return rule(s, [...base, extra]);
    },
    html: (name) => `<h2 class="${name}">Summer reading</h2>`,
    tip: "Decorated letters are harder to read. Use them for a short heading, and check the contrast of the main colour.",
  },
  {
    id: "mesh", label: "Mesh gradient", summary: "Four soft colours you can place anywhere.", sample: "",
    controls: [
      ...([["#fda4af", 15, 20], ["#93c5fd", 85, 15], ["#fde68a", 20, 85], ["#c4b5fd", 80, 80]] as const).flatMap(([color, x, y], index) => [
        c(`c${index}`, `Colour ${index + 1}`, color), n(`x${index}`, `Colour ${index + 1}, across`, 0, 100, x, "%"), n(`y${index}`, `Colour ${index + 1}, down`, 0, 100, y, "%"),
      ]),
      n("spread", "Spread", 20, 100, 60, "%"), c("base", "Colour behind", "#f8fafc"),
    ],
    css: (v, s) => rule(s, [
      "min-height: 260px;", `background-color: ${v.base};`,
      `background-image:\n${[0, 1, 2, 3].map((index) => `    radial-gradient(at ${v[`x${index}`]}% ${v[`y${index}`]}%, ${v[`c${index}`]} 0, transparent ${v.spread}%)`).join(",\n")};`,
    ]),
    html: (name) => `<section class="${name}"></section>`,
    tip: "Text on top crosses several colours. Check it against the lightest and the darkest part.",
  },
  {
    id: "noise", label: "Noise", summary: "Real random grain, drawn by the browser with no image file.", sample: "",
    controls: [
      o("kind", "Grain", "fractalNoise", [["fractalNoise", "Fine grain"], ["turbulence", "Marbled"]]),
      n("frequency", "Fineness", 0.01, 1.5, 0.8, "", 0.01), n("octaves", "Detail", 1, 6, 3, ""), n("opacity", "Strength", 0, 100, 35, "%"), n("tile", "Tile size", 80, 400, 200), c("base", "Colour behind", "#dbeafe"),
    ],
    css: (v, s) => rule(s, [
      "min-height: 260px;", `background-color: ${v.base};`,
      `background-image: ${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="${v.tile}" height="${v.tile}"><filter id="n"><feTurbulence type="${v.kind}" baseFrequency="${v.frequency}" numOctaves="${v.octaves}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#n)" opacity="${round(Number(v.opacity) / 100)}"/></svg>`)};`,
      `background-size: ${v.tile}px ${v.tile}px;`,
    ]),
    html: (name) => `<section class="${name}"></section>`,
    tip: "Keep it faint behind text. Strong grain breaks up the edges of letters.",
  },
  {
    id: "wave", label: "Moving wave", summary: "A repeating wave that drifts sideways and stops for people who ask for less motion.", sample: "",
    controls: [n("height", "Height", 30, 200, 90), n("length", "Wave length", 120, 800, 400), n("curve", "Curve", 5, 95, 60, "%"), n("speed", "Seconds for one wave", 2, 30, 10, "s"), c("color", "Wave colour", "#1d4ed8"), c("base", "Colour behind", "#eff6ff")],
    css: (v, s) => {
      const height = Number(v.height), length = Number(v.length), middle = height / 2, lift = round((middle * Number(v.curve)) / 100);
      const path = `M0 ${middle}Q${length / 4} ${round(middle - lift)} ${length / 2} ${middle}T${length} ${middle}V${height}H0Z`;
      const name = `${s.replace(/^\./, "")}-drift`;
      return [
        rule(s, [`height: ${height}px;`, `background: ${v.base} ${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${length} ${height}" width="${length}" height="${height}"><path fill="${v.color}" d="${path}"/></svg>`)} repeat-x 0 100% / ${length}px ${height}px;`]),
        `@media (prefers-reduced-motion: no-preference) {\n  ${s} {\n    animation: ${name} ${v.speed}s linear infinite;\n  }\n}`,
        `@keyframes ${name} {\n  to { background-position-x: ${length}px; }\n}`,
      ].join("\n\n");
    },
    html: (name) => `<div class="${name}" aria-hidden="true"></div>`,
    tip: "Movement that never stops can distract people from reading. Keep it slow and away from text, or give people a way to pause it.",
  },
];

export const getEffect = (id: string) => EFFECTS.find((effect) => effect.id === id) ?? EFFECTS[0];
export const initialValues = (effect: Effect): Values => Object.fromEntries(effect.controls.map((control) => [control.key, control.initial]));

/** Replaces anything out of range, unknown or malformed with a safe value. */
export function cleanValues(effect: Effect, values: Values): Values {
  return Object.fromEntries(effect.controls.map((control) => {
    const value = values[control.key];
    if (control.type === "number") { const number = Number(value); return [control.key, Number.isFinite(number) && value !== "" ? Math.min(control.max, Math.max(control.min, number)) : control.initial]; }
    if (control.type === "color") return [control.key, HEX.test(String(value)) ? String(value) : control.initial];
    return [control.key, control.options.some(([option]) => option === value) ? String(value) : control.initial];
  }));
}
export const buildCss = (effect: Effect, values: Values, selector: string) => effect.css(cleanValues(effect, values), selector);
