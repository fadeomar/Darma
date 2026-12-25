import { contrastRatio, parseColor } from "@/app/tools/contrast-checker/contrast";

/** Primitive tokens: names for raw values. */
export const PRIMITIVES = {
  "blue-300": "#93c5fd", "blue-500": "#3b82f6", "blue-700": "#1d4ed8",
  "green-300": "#86efac", "green-600": "#16a34a", "green-800": "#166534",
  "grey-50": "#f9fafb", "grey-900": "#111827", white: "#ffffff",
} as const;
export type PrimitiveName = keyof typeof PRIMITIVES;

export const ACTION_CHOICES: PrimitiveName[] = ["blue-300", "blue-500", "blue-700", "green-300", "green-600", "green-800"];
export const THEMES = {
  light: { surface: "grey-50", text: "grey-900" },
  dark: { surface: "grey-900", text: "grey-50" },
} as const satisfies Record<string, Record<string, PrimitiveName>>;
export type ThemeName = keyof typeof THEMES;

export type TokenChoice = { action: PrimitiveName; onAction: PrimitiveName };
export const START_TOKENS: Record<ThemeName, TokenChoice> = {
  light: { action: "blue-500", onAction: "white" },
  dark: { action: "blue-500", onAction: "white" },
};

export const contrastBetween = (a: PrimitiveName, b: PrimitiveName) => contrastRatio(parseColor(PRIMITIVES[a])!, parseColor(PRIMITIVES[b])!);

export function auditTheme(theme: ThemeName, choice: TokenChoice) {
  const { surface, text } = THEMES[theme];
  return [
    { label: "Page text on the page", ratio: contrastBetween(text, surface), needed: 4.5 },
    { label: "Button text on the button", ratio: contrastBetween(choice.onAction, choice.action), needed: 4.5 },
    { label: "Button edge against the page", ratio: contrastBetween(choice.action, surface), needed: 3 },
  ].map((row) => ({ ...row, passed: row.ratio >= row.needed }));
}

export function tokensToCss(choices: Record<ThemeName, TokenChoice>) {
  const used = [...new Set((["light", "dark"] as const).flatMap((theme) => [THEMES[theme].surface, THEMES[theme].text, choices[theme].action, choices[theme].onAction]))].sort();
  const semantic = (theme: ThemeName, indent: string) => [
    ["surface", THEMES[theme].surface], ["text", THEMES[theme].text], ["action", choices[theme].action], ["on-action", choices[theme].onAction],
  ].map(([role, value]) => `${indent}--color-${role}: var(--${value});`).join("\n");
  return `:root {\n${used.map((name) => `  --${name}: ${PRIMITIVES[name]};`).join("\n")}\n\n${semantic("light", "  ")}\n}\n\n@media (prefers-color-scheme: dark) {\n  :root {\n${semantic("dark", "    ")}\n  }\n}`;
}
