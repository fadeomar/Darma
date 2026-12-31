import {
  DEFAULT_QR_FORM,
  QR_FIELD_LIMIT,
  buildQRPayload,
  validateQRForm,
  type QRContentType,
  type QRErrorCorrectionLevel,
  type QRFormState,
  type QRWifiEncryption,
} from "./qr";

export type QROptions = {
  size: number;
  margin: number;
  foreground: string;
  background: string;
  errorCorrectionLevel: QRErrorCorrectionLevel;
  transparentBackground: boolean;
};

export type QRAuditSeverity = "error" | "warning" | "info" | "pass";

export type QRAuditCheck = {
  id: string;
  title: string;
  message: string;
  severity: QRAuditSeverity;
};

export type QRSummaryCard = {
  label: string;
  value: string;
  detail: string;
};

export type QRProjectFile = {
  schema: "darma.qr-code";
  version: 1;
  exportedAt: string;
  form: QRFormState;
  options: QROptions;
};

type JsonRecord = Record<string, unknown>;

const CONTENT_TYPES: readonly QRContentType[] = [
  "url",
  "text",
  "whatsapp",
  "email",
  "phone",
  "sms",
  "wifi",
  "vcard",
  "location",
  "event",
];

const WIFI_ENCRYPTION: readonly QRWifiEncryption[] = ["WPA", "WEP", "nopass"];
const ERROR_LEVELS: readonly QRErrorCorrectionLevel[] = ["L", "M", "Q", "H"];

export const DEFAULT_QR_OPTIONS: QROptions = {
  size: 320,
  margin: 4,
  foreground: "#111827",
  background: "#ffffff",
  errorCorrectionLevel: "M",
  transparentBackground: false,
};

export const QR_TYPE_LABELS: Record<QRContentType, string> = {
  url: "Website URL",
  text: "Plain text",
  whatsapp: "WhatsApp message",
  email: "Email",
  phone: "Phone",
  sms: "SMS",
  wifi: "WiFi",
  vcard: "Contact card",
  location: "Location",
  event: "Calendar event",
};

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function choice<T extends string>(value: unknown, fallback: T, allowed: readonly T[]): T {
  return typeof value === "string" && allowed.includes(value as T) ? (value as T) : fallback;
}

function cleanString(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  return value.replace(/\u0000/g, "").slice(0, QR_FIELD_LIMIT);
}

function cleanBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function clampNumber(value: unknown, fallback: number, min: number, max: number, step = 1): number {
  const parsed = typeof value === "string" && value.trim() ? Number(value) : value;
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) return fallback;
  const clamped = Math.min(max, Math.max(min, parsed));
  return Math.round(clamped / step) * step;
}

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const input = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(input)) return input.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(input)) {
    const [, r, g, b] = input;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

export function normalizeQRForm(input: unknown, fallback: QRFormState = DEFAULT_QR_FORM): QRFormState {
  const source = isRecord(input) ? input : {};
  return {
    type: choice(source.type, fallback.type, CONTENT_TYPES),
    url: cleanString(source.url, fallback.url),
    text: cleanString(source.text, fallback.text),
    whatsappPhone: cleanString(source.whatsappPhone, fallback.whatsappPhone),
    whatsappMessage: cleanString(source.whatsappMessage, fallback.whatsappMessage),
    emailTo: cleanString(source.emailTo, fallback.emailTo),
    emailSubject: cleanString(source.emailSubject, fallback.emailSubject),
    emailBody: cleanString(source.emailBody, fallback.emailBody),
    phone: cleanString(source.phone, fallback.phone),
    smsPhone: cleanString(source.smsPhone, fallback.smsPhone),
    smsMessage: cleanString(source.smsMessage, fallback.smsMessage),
    wifiSsid: cleanString(source.wifiSsid, fallback.wifiSsid),
    wifiPassword: cleanString(source.wifiPassword, fallback.wifiPassword),
    wifiEncryption: choice(source.wifiEncryption, fallback.wifiEncryption, WIFI_ENCRYPTION),
    wifiHidden: cleanBoolean(source.wifiHidden, fallback.wifiHidden),
    contactFirstName: cleanString(source.contactFirstName, fallback.contactFirstName),
    contactLastName: cleanString(source.contactLastName, fallback.contactLastName),
    contactOrg: cleanString(source.contactOrg, fallback.contactOrg),
    contactTitle: cleanString(source.contactTitle, fallback.contactTitle),
    contactPhone: cleanString(source.contactPhone, fallback.contactPhone),
    contactEmail: cleanString(source.contactEmail, fallback.contactEmail),
    contactWebsite: cleanString(source.contactWebsite, fallback.contactWebsite),
    contactAddress: cleanString(source.contactAddress, fallback.contactAddress),
    latitude: cleanString(source.latitude, fallback.latitude),
    longitude: cleanString(source.longitude, fallback.longitude),
    locationLabel: cleanString(source.locationLabel, fallback.locationLabel),
    eventTitle: cleanString(source.eventTitle, fallback.eventTitle),
    eventStart: cleanString(source.eventStart, fallback.eventStart),
    eventEnd: cleanString(source.eventEnd, fallback.eventEnd),
    eventLocation: cleanString(source.eventLocation, fallback.eventLocation),
    eventDescription: cleanString(source.eventDescription, fallback.eventDescription),
  };
}

export function normalizeQROptions(input: unknown, fallback: QROptions = DEFAULT_QR_OPTIONS): QROptions {
  const source = isRecord(input) ? input : {};
  return {
    size: clampNumber(source.size, fallback.size, 160, 1024, 16),
    margin: clampNumber(source.margin, fallback.margin, 0, 12),
    foreground: normalizeHexColor(source.foreground, fallback.foreground),
    background: normalizeHexColor(source.background, fallback.background),
    errorCorrectionLevel: choice(source.errorCorrectionLevel, fallback.errorCorrectionLevel, ERROR_LEVELS),
    transparentBackground: cleanBoolean(source.transparentBackground, fallback.transparentBackground),
  };
}

const OPTION_LABELS: Record<keyof QROptions, string> = {
  size: "PNG size",
  margin: "quiet zone",
  foreground: "foreground color",
  background: "background color",
  errorCorrectionLevel: "error correction",
  transparentBackground: "transparent background",
};

/** Names every value that was present but unusable, so an import never swaps in a default silently. */
function findReplacedValues(source: { form: JsonRecord; options: JsonRecord }, form: QRFormState, options: QROptions): string[] {
  const replaced: string[] = [];
  for (const key of Object.keys(form) as (keyof QRFormState)[]) {
    const value = source.form[key];
    if (value === undefined) continue;
    if (typeof value !== typeof form[key] || (key === "wifiEncryption" && value !== form[key])) replaced.push(key);
  }
  for (const key of Object.keys(options) as (keyof QROptions)[]) {
    const value = source.options[key];
    if (value === undefined) continue;
    const kept = key === "foreground" || key === "background"
      ? Boolean(normalizeHexColor(value, ""))
      : value === options[key];
    if (!kept) replaced.push(OPTION_LABELS[key]);
  }
  return replaced;
}

export function parseQRProject(input: string): { form: QRFormState; options: QROptions; replaced?: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }

  if (!isRecord(parsed)) throw new Error("The project file must contain a JSON object.");
  if (parsed.schema !== "darma.qr-code") throw new Error("This is not a Darma QR Code project file.");
  if (parsed.version !== 1) throw new Error("This QR project version is not supported.");
  if (!isRecord(parsed.form)) throw new Error("The project is missing its form fields.");
  if (!isRecord(parsed.options)) throw new Error("The project is missing its appearance settings.");
  if (parsed.form.type !== undefined && !CONTENT_TYPES.includes(parsed.form.type as QRContentType)) {
    throw new Error("The project uses a QR type this tool does not support.");
  }
  for (const key of Object.keys(DEFAULT_QR_FORM)) {
    const value = parsed.form[key];
    if (typeof value === "string" && value.length > QR_FIELD_LIMIT) {
      throw new Error(`The ${key} field exceeds the ${QR_FIELD_LIMIT}-character project limit.`);
    }
  }

  const form = normalizeQRForm(parsed.form);
  const options = normalizeQROptions(parsed.options);
  const replaced = findReplacedValues({ form: parsed.form, options: parsed.options }, form, options);
  return { form, options, ...(replaced.length ? { replaced } : {}) };
}

export function createQRProject(form: QRFormState, options: QROptions, exportedAt = new Date().toISOString()): QRProjectFile {
  return {
    schema: "darma.qr-code",
    version: 1,
    exportedAt,
    form: normalizeQRForm(form),
    options: normalizeQROptions(options),
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex, "#000000");
  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16),
  ];
}

function linearize(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(linearize) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function calculateContrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  const light = Math.max(a, b);
  const dark = Math.min(a, b);
  return (light + 0.05) / (dark + 0.05);
}

export function payloadDensityLabel(length: number): string {
  if (length <= 120) return "Light";
  if (length <= 500) return "Medium";
  if (length <= 1000) return "Dense";
  return "Very dense";
}

export function summarizeQRAudit(checks: QRAuditCheck[]) {
  return checks.reduce(
    (summary, check) => {
      summary[check.severity] += 1;
      return summary;
    },
    { error: 0, warning: 0, info: 0, pass: 0 },
  );
}

export function buildQRAudit(form: QRFormState, options: QROptions, modules?: number): QRAuditCheck[] {
  const normalizedOptions = normalizeQROptions(options);
  const payload = buildQRPayload(form);
  const formMessages = validateQRForm(form);
  const checks: QRAuditCheck[] = [];

  if (formMessages.length) {
    checks.push({
      id: "input",
      title: "Input validation",
      message: formMessages.join(" "),
      severity: "error",
    });
  } else {
    checks.push({
      id: "input",
      title: "Input validation",
      message: "The selected content type has all required fields and a usable payload.",
      severity: "pass",
    });
  }

  if (normalizedOptions.transparentBackground) {
    checks.push({
      id: "contrast",
      title: "Background contrast",
      message: "A transparent QR inherits its final background. Test the exported asset on every surface where it will appear.",
      severity: "warning",
    });
  } else {
    const ratio = calculateContrastRatio(normalizedOptions.foreground, normalizedOptions.background);
    const darkOnLight = luminance(normalizedOptions.foreground) < luminance(normalizedOptions.background);
    checks.push({
      id: "contrast",
      title: "Contrast",
      message: !darkOnLight
        ? `${ratio.toFixed(2)}:1. Choose a darker foreground. Some scanners struggle with light modules on dark backgrounds.`
        : ratio < 4.5
          ? `${ratio.toFixed(2)}:1. Increase the contrast between the foreground and background.`
          : `${ratio.toFixed(2)}:1. No contrast issues detected.`,
      severity: !darkOnLight || ratio < 4.5 ? "warning" : "pass",
    });
  }

  checks.push({
    id: "quiet-zone",
    title: "Quiet zone",
    message: normalizedOptions.margin >= 4
      ? `${normalizedOptions.margin} modules. Quiet zone is valid.`
      : `${normalizedOptions.margin} ${normalizedOptions.margin === 1 ? "module" : "modules"}. Increase the quiet zone to at least four modules.`,
    severity: normalizedOptions.margin >= 4 ? "pass" : "warning",
  });

  const pixelsPerModule = modules ? Math.floor(normalizedOptions.size / (modules + 2 * normalizedOptions.margin)) : null;
  const smallExport = normalizedOptions.size < 256 || (pixelsPerModule !== null && pixelsPerModule < 3);
  checks.push({
    id: "size",
    title: "Export resolution",
    message: `${normalizedOptions.size}px square.${pixelsPerModule !== null ? ` At least ${pixelsPerModule}px per module in the PNG.` : ""}${smallExport ? " Increase the PNG size or use SVG for print." : ""}`,
    severity: smallExport ? "warning" : "pass",
  });

  const length = new TextEncoder().encode(payload).length;
  const dense = length > 800 || (modules !== undefined && modules >= 97);
  checks.push({
    id: "payload",
    title: "Payload density",
    message: `${length} encoded bytes${modules ? ` · ${modules} × ${modules} modules` : ""}.${dense ? " The pattern may be difficult to scan at small sizes. Shorten the content or enlarge the export." : ""}`,
    severity: dense ? "warning" : length > 400 ? "info" : "pass",
  });

  // WPA passwords have 8 to 63 characters, or 64 when entered as a hexadecimal key.
  if (form.type === "wifi" && form.wifiEncryption === "WPA" && form.wifiPassword
    && (form.wifiPassword.length < 8 || form.wifiPassword.length > 63) && !/^[0-9a-f]{64}$/i.test(form.wifiPassword)) {
    checks.push({
      id: "wifi-password",
      title: "WiFi password length",
      message: "WPA passwords have 8 to 63 characters. Check the password, or phones may not be able to join.",
      severity: "warning",
    });
  }

  if (form.type === "wifi" && form.wifiPassword) {
    checks.push({
      id: "sensitive-data",
      title: "WiFi password visibility",
      message: "Anyone who scans or decodes this QR can read the embedded network password. Share it only in the intended environment.",
      severity: "warning",
    });
  } else if (["vcard", "phone", "sms", "whatsapp", "event", "location", "email"].includes(form.type)) {
    checks.push({
      id: "sensitive-data",
      title: "Personal details",
      message: "Review any contact details, addresses, and event information before sharing the code.",
      severity: "info",
    });
  }

  checks.push({
    id: "scan-test",
    title: "Real-device scan test",
    message: "Scan the final PNG or SVG from at least one phone before printing or distributing it.",
    severity: "info",
  });

  return checks;
}

export function buildQRSummary(form: QRFormState, options: QROptions, checks: QRAuditCheck[]): QRSummaryCard[] {
  const payload = buildQRPayload(form);
  const counts = summarizeQRAudit(checks);
  const ratio = options.transparentBackground ? null : calculateContrastRatio(options.foreground, options.background);
  const readiness = counts.error ? "Needs input" : counts.warning ? "Review" : "Checks passed";

  return [
    { label: "Content", value: QR_TYPE_LABELS[form.type], detail: payload ? `${payload.length} encoded characters` : "Waiting for valid input" },
    { label: "Density", value: payloadDensityLabel(new TextEncoder().encode(payload).length), detail: `${options.errorCorrectionLevel} error correction` },
    { label: "Contrast", value: ratio ? `${ratio.toFixed(2)}:1` : "Transparent", detail: checks.find((check) => check.id === "contrast")?.message ?? "Review background contrast" },
    { label: "Readiness", value: readiness, detail: counts.error ? `${counts.error} error${counts.error === 1 ? "" : "s"}` : counts.warning ? `${counts.warning} warning${counts.warning === 1 ? "" : "s"}` : `${counts.pass} checks passed` },
  ];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function buildQRHtmlSnippet({ filename = "qr-code.svg", alt = "Scan QR code", size = 320 } = {}): string {
  const safeSize = Math.max(1, Math.round(Number.isFinite(size) ? size : 320));
  return `<figure class="qr-code">\n  <img src="${escapeHtml(filename)}" width="${safeSize}" height="${safeSize}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async" />\n  <figcaption>Scan to open the shared content.</figcaption>\n</figure>`;
}

export function buildQRCssSnippet(): string {
  return `.qr-code {\n  display: grid;\n  justify-items: center;\n  gap: 0.75rem;\n  margin: 0;\n}\n\n.qr-code img {\n  display: block;\n  width: min(100%, 20rem);\n  height: auto;\n}\n\n.qr-code figcaption {\n  font: 500 0.875rem/1.5 system-ui, sans-serif;\n  color: #475569;\n}`;
}

export function buildQRReactComponent({ filename = "/qr-code.svg", componentName = "QrCodeCard", size = 320 } = {}): string {
  const safeName = /^[A-Za-z_$][\w$]*$/.test(componentName) ? componentName : "QrCodeCard";
  const safeSize = Math.max(1, Math.round(Number.isFinite(size) ? size : 320));
  return `type ${safeName}Props = {\n  alt?: string;\n  caption?: string;\n  className?: string;\n};\n\nexport function ${safeName}({\n  alt = "Scan QR code",\n  caption = "Scan to open the shared content.",\n  className,\n}: ${safeName}Props) {\n  return (\n    <figure className={className}>\n      <img\n        src=${JSON.stringify(filename)}\n        width={${safeSize}}\n        height={${safeSize}}\n        alt={alt}\n        loading="lazy"\n        decoding="async"\n      />\n      <figcaption>{caption}</figcaption>\n    </figure>\n  );\n}\n`;
}

export function buildQRMarkdownReport(form: QRFormState, options: QROptions, checks: QRAuditCheck[]): string {
  const payload = buildQRPayload(form);
  const counts = summarizeQRAudit(checks);
  const checkRows = checks.map((check) => `- **${check.severity.toUpperCase()}: ${check.title}.** ${check.message}`).join("\n");

  const backtickRuns: string[] = payload.match(/`+/g) ?? [];
  const fence = "`".repeat(backtickRuns.reduce((length, run) => Math.max(length, run.length + 1), 3));

  return `# Darma QR Code production report\n\n## Summary\n\n- Content type: ${QR_TYPE_LABELS[form.type]}\n- Payload length: ${payload.length} characters\n- Export size: ${options.size}px\n- Quiet zone: ${options.margin} modules\n- Error correction: ${options.errorCorrectionLevel}\n- Foreground: ${options.foreground}\n- Background: ${options.transparentBackground ? "transparent" : options.background}\n- Audit: ${counts.error} errors, ${counts.warning} warnings, ${counts.pass} passes\n\n## Production checks\n\n${checkRows}\n\n## Payload\n\n${fence}text\n${payload}\n${fence}\n\nGenerated locally with Darma Tools.\n`;
}
