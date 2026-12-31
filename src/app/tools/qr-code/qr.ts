export type QRContentType =
  | "url"
  | "text"
  | "whatsapp"
  | "email"
  | "phone"
  | "sms"
  | "wifi"
  | "vcard"
  | "location"
  | "event";

export const QR_FIELD_LIMIT = 8000;

export type QRErrorCorrectionLevel = "L" | "M" | "Q" | "H";
export type QRWifiEncryption = "WPA" | "WEP" | "nopass";

export type QRFormState = {
  type: QRContentType;
  url: string;
  text: string;
  whatsappPhone: string;
  whatsappMessage: string;
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  phone: string;
  smsPhone: string;
  smsMessage: string;
  wifiSsid: string;
  wifiPassword: string;
  wifiEncryption: QRWifiEncryption;
  wifiHidden: boolean;
  contactFirstName: string;
  contactLastName: string;
  contactOrg: string;
  contactTitle: string;
  contactPhone: string;
  contactEmail: string;
  contactWebsite: string;
  contactAddress: string;
  latitude: string;
  longitude: string;
  locationLabel: string;
  eventTitle: string;
  eventStart: string;
  eventEnd: string;
  eventLocation: string;
  eventDescription: string;
};

export const DEFAULT_QR_FORM: QRFormState = {
  type: "url",
  url: "",
  text: "",
  whatsappPhone: "",
  whatsappMessage: "",
  emailTo: "",
  emailSubject: "",
  emailBody: "",
  phone: "",
  smsPhone: "",
  smsMessage: "",
  wifiSsid: "",
  wifiPassword: "",
  wifiEncryption: "WPA",
  wifiHidden: false,
  contactFirstName: "",
  contactLastName: "",
  contactOrg: "",
  contactTitle: "",
  contactPhone: "",
  contactEmail: "",
  contactWebsite: "",
  contactAddress: "",
  latitude: "",
  longitude: "",
  locationLabel: "",
  eventTitle: "",
  eventStart: "",
  eventEnd: "",
  eventLocation: "",
  eventDescription: "",
};

export type QRPreset = {
  id: string;
  title: string;
  description: string;
  values: Partial<QRFormState>;
};

export const QR_PRESETS: QRPreset[] = [
  {
    id: "restaurant-menu",
    title: "Restaurant menu QR",
    description: "A menu link customers can scan at a table.",
    values: { type: "url", url: "https://example.com/menu" },
  },
  {
    id: "wifi",
    title: "Guest WiFi QR",
    description: "Share guest WiFi without reading out the password.",
    values: { type: "wifi", wifiSsid: "Example Guest Network", wifiPassword: "guest-password", wifiEncryption: "WPA" },
  },
  {
    id: "whatsapp-order",
    title: "WhatsApp order QR",
    description: "Start an order message in WhatsApp.",
    values: { type: "whatsapp", whatsappPhone: "+12025550147", whatsappMessage: "Hi, I would like to place an order." },
  },
  {
    id: "lesson-link",
    title: "Teacher lesson link QR",
    description: "Share a lesson resource with students.",
    values: { type: "url", url: "https://example.com/lesson" },
  },
  {
    id: "business-contact",
    title: "Business contact QR",
    description: "A quick vCard for a business owner or team member.",
    values: {
      type: "vcard",
      contactFirstName: "Sam",
      contactLastName: "Example",
      contactOrg: "Example Studio",
      contactTitle: "Creator",
      contactPhone: "+12025550147",
      contactEmail: "hello@example.com",
      contactWebsite: "https://example.com",
    },
  },
  {
    id: "event-invite",
    title: "Event invitation QR",
    description: "Create a calendar event scan target.",
    values: {
      type: "event",
      eventTitle: "Open Studio",
      eventStart: "2030-07-01T18:00",
      eventEnd: "2030-07-01T20:00",
      eventLocation: "Main Hall",
      eventDescription: "Bring your ticket and a friend.",
    },
  },
  {
    id: "product-page",
    title: "Product page QR",
    description: "Link packaging or shelf signage to a product page.",
    values: { type: "url", url: "https://example.com/products/focus-lamp" },
  },
  {
    id: "feedback-form",
    title: "Feedback form QR",
    description: "Send customers directly to a feedback or survey form.",
    values: { type: "url", url: "https://example.com/feedback" },
  },
  {
    id: "portfolio",
    title: "Portfolio QR",
    description: "A simple portfolio link for resumes, business cards, or event badges.",
    values: { type: "url", url: "https://example.com/portfolio" },
  },
  {
    id: "email-support",
    title: "Support email QR",
    description: "Open a pre-addressed support email with a useful subject.",
    values: { type: "email", emailTo: "support@example.com", emailSubject: "Support request", emailBody: "Hi, I need help with my order." },
  },
  {
    id: "phone-reception",
    title: "Reception phone QR",
    description: "Start a call from signage, a brochure, or a contact sheet.",
    values: { type: "phone", phone: "+12025550147" },
  },
  {
    id: "sms-checkin",
    title: "SMS check-in QR",
    description: "Prepare a short check-in message for an event or service desk.",
    values: { type: "sms", smsPhone: "+12025550147", smsMessage: "Hi, I have arrived for my appointment." },
  },
  {
    id: "whatsapp-support",
    title: "WhatsApp support QR",
    description: "Open a support conversation with a prepared first message.",
    values: { type: "whatsapp", whatsappPhone: "+12025550147", whatsappMessage: "Hi, I need support with my account." },
  },
  {
    id: "guest-wifi-open",
    title: "Open guest WiFi QR",
    description: "Share a network that does not require a password.",
    values: { type: "wifi", wifiSsid: "Example Open Network", wifiEncryption: "nopass" },
  },
  {
    id: "hidden-wifi",
    title: "Hidden WiFi QR",
    description: "Share credentials for a hidden WPA network.",
    values: { type: "wifi", wifiSsid: "Example Hidden Network", wifiPassword: "replace-this-password", wifiEncryption: "WPA", wifiHidden: true },
  },
  {
    id: "conference-contact",
    title: "Conference contact QR",
    description: "A fuller contact card for networking and conference badges.",
    values: {
      type: "vcard",
      contactFirstName: "Alex",
      contactLastName: "Morgan",
      contactOrg: "Example Studio",
      contactTitle: "Product Designer",
      contactPhone: "+12025550147",
      contactEmail: "alex@example.com",
      contactWebsite: "https://example.com",
      contactAddress: "123 Main Street",
    },
  },
  {
    id: "store-location",
    title: "Store location QR",
    description: "Open coordinates for a shop, venue, pickup point, or meeting place.",
    values: { type: "location", latitude: "0", longitude: "0", locationLabel: "Example coordinates" },
  },
  {
    id: "workshop-event",
    title: "Workshop calendar QR",
    description: "Share a workshop with time, place, and a short attendee note.",
    values: {
      type: "event",
      eventTitle: "Design Systems Workshop",
      eventStart: "2030-09-15T10:00",
      eventEnd: "2030-09-15T12:00",
      eventLocation: "Workshop Room A",
      eventDescription: "Bring a laptop and charger.",
    },
  },
  {
    id: "emergency-note",
    title: "Plain-text emergency note",
    description: "Encode a short offline instruction or reference code without a URL.",
    values: { type: "text", text: "Emergency contact desk: Building B, reception level." },
  },
  {
    id: "simple-website",
    title: "Simple website QR",
    description: "A plain website QR for flyers, posters, or profiles.",
    values: { type: "url", url: "https://example.com" },
  },
];

function clean(value: string) {
  return value.trim();
}

function stripPhone(value: string) {
  return value.replace(/[^\d+]/g, "");
}

function stripPhoneDigits(value: string) {
  return value.replace(/\D/g, "");
}

function escapeWifi(value: string) {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

function escapeVCard(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function formatCalendarDate(value: string) {
  const seconds = value.length === 16 ? `${value}:00` : value.slice(0, 19);
  return seconds.replace(/[-:]/g, "");
}

function isLocalCalendarDate(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{1,3})?)?$/.test(value) || value.startsWith("0000")) return false;
  // Validate wall-clock dates without applying this browser's time zone or DST.
  const date = new Date(`${value}Z`);
  const seconds = value.length === 16 ? `${value}:00` : value.slice(0, 19);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 19) === seconds;
}

function isPhoneNumber(value: string, international = false) {
  if (!/^\+?[0-9 ().-]+$/.test(clean(value))) return false;
  const digits = stripPhoneDigits(value);
  return international ? /^[1-9][0-9]{6,14}$/.test(digits) : /^\d{3,15}$/.test(digits);
}

function encodeUriPart(value: string) {
  return encodeURIComponent(value.replace(/[\uD800-\uDFFF]/gu, "\ufffd"));
}

export function isValidUrl(value: string) {
  if (!/^https?:\/\/[^\s\\/]/i.test(value) || /[\s\u0000-\u001f]/u.test(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Offers https:// for an address typed without it, such as example.com/menu. */
export function suggestHttpsUrl(value: string): string {
  const address = clean(value);
  if (!address || address.includes("@") || /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(address)) return "";
  const url = `https://${address}`;
  if (!isValidUrl(url)) return "";
  // A real host ends in a name, so numbers such as 3.14 are left alone.
  return /\.[^\d.][^.]*$/.test(new URL(url).hostname) ? url : "";
}

export function isValidEmail(value: string) {
  return /^[^\s@<>,;:"]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value) && !/[\u0000-\u001f\u007f]/u.test(value);
}

export function buildQRPayload(form: QRFormState): string {
  if (form.type === "url") return clean(form.url);
  if (form.type === "text") return form.text;
  if (form.type === "whatsapp") {
    const phone = stripPhoneDigits(form.whatsappPhone);
    // Spaces must be %20. A "+" can appear as a plus sign in the chat.
    return `https://wa.me/${phone}${form.whatsappMessage ? `?text=${encodeUriPart(form.whatsappMessage)}` : ""}`;
  }
  if (form.type === "email") {
    const recipient = encodeUriPart(clean(form.emailTo)).replace("%40", "@");
    const query = [
      form.emailSubject && `subject=${encodeUriPart(form.emailSubject.replace(/[\r\n]+/g, " "))}`,
      form.emailBody && `body=${encodeUriPart(form.emailBody.replace(/\r\n?|\n/g, "\r\n"))}`,
    ].filter(Boolean).join("&");
    return `mailto:${recipient}${query ? `?${query}` : ""}`;
  }
  if (form.type === "phone") return `tel:${stripPhone(form.phone)}`;
  if (form.type === "sms") {
    const phone = stripPhone(form.smsPhone);
    return form.smsMessage ? `SMSTO:${phone}:${form.smsMessage}` : `SMSTO:${phone}`;
  }
  if (form.type === "wifi") {
    const security = form.wifiEncryption === "nopass" ? "nopass" : form.wifiEncryption;
    const password = security === "nopass" ? "" : `P:${escapeWifi(form.wifiPassword)};`;
    const hidden = form.wifiHidden ? "H:true;" : "";
    return `WIFI:T:${security};S:${escapeWifi(form.wifiSsid)};${password}${hidden};`;
  }
  if (form.type === "vcard") {
    const firstName = clean(form.contactFirstName);
    const lastName = clean(form.contactLastName);
    const fullName = clean(`${firstName} ${lastName}`) || clean(form.contactOrg);
    return [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `N:${escapeVCard(lastName)};${escapeVCard(firstName)};;;`,
      fullName ? `FN:${escapeVCard(fullName)}` : "",
      form.contactOrg ? `ORG:${escapeVCard(form.contactOrg)}` : "",
      form.contactTitle ? `TITLE:${escapeVCard(form.contactTitle)}` : "",
      form.contactPhone ? `TEL:${escapeVCard(clean(form.contactPhone))}` : "",
      form.contactEmail ? `EMAIL:${escapeVCard(clean(form.contactEmail))}` : "",
      // A vCard URL is not text, so commas and semicolons stay as they are.
      form.contactWebsite ? `URL:${clean(form.contactWebsite)}` : "",
      form.contactAddress ? `ADR:;;${escapeVCard(form.contactAddress)};;;;` : "",
      "END:VCARD",
    ].filter(Boolean).join("\r\n");
  }
  if (form.type === "location") {
    const lat = clean(form.latitude);
    const lng = clean(form.longitude);
    const label = clean(form.locationLabel);
    return label ? `geo:${lat},${lng}?q=${encodeUriPart(`${lat},${lng} (${label})`)}` : `geo:${lat},${lng}`;
  }

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `SUMMARY:${escapeVCard(form.eventTitle)}`,
    `DTSTART:${formatCalendarDate(form.eventStart)}`,
    form.eventEnd ? `DTEND:${formatCalendarDate(form.eventEnd)}` : "",
    form.eventLocation ? `LOCATION:${escapeVCard(form.eventLocation)}` : "",
    form.eventDescription ? `DESCRIPTION:${escapeVCard(form.eventDescription)}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean).join("\r\n");
}

type QRFieldName = Exclude<keyof QRFormState, "type">;
export type QRFormIssue = { field: QRFieldName; message: string; missing?: boolean };

export function getQRFormIssues(form: QRFormState): QRFormIssue[] {
  const issues: QRFormIssue[] = [];
  const add = (field: QRFieldName, message: string, missing = false) => issues.push({ field, message, missing });

  switch (form.type) {
    case "url":
      if (!clean(form.url)) add("url", "Enter a website URL.", true);
      else if (/\s/.test(clean(form.url))) add("url", "Remove the spaces from the URL.");
      else if (!isValidUrl(clean(form.url))) add("url", "Use a full URL starting with http:// or https://.");
      break;
    case "text":
      if (!clean(form.text)) add("text", "Enter text to encode.", true);
      break;
    case "whatsapp":
      if (!isPhoneNumber(form.whatsappPhone, true)) add("whatsappPhone", "Enter a WhatsApp phone number with country code.", !clean(form.whatsappPhone));
      break;
    case "email":
      if (!isValidEmail(clean(form.emailTo))) add("emailTo", "Enter a valid email address.", !clean(form.emailTo));
      break;
    case "phone":
      if (!isPhoneNumber(form.phone)) add("phone", "Enter a valid phone number with digits and an optional leading +.", !clean(form.phone));
      break;
    case "sms":
      if (!isPhoneNumber(form.smsPhone)) add("smsPhone", "Enter a valid SMS phone number.", !clean(form.smsPhone));
      break;
    case "wifi":
      if (!clean(form.wifiSsid)) add("wifiSsid", "Enter the WiFi network name.", true);
      if (form.wifiEncryption !== "nopass" && !form.wifiPassword) add("wifiPassword", "Enter the WiFi password, or choose No password.", true);
      break;
    case "vcard":
      if (!clean(`${form.contactFirstName}${form.contactLastName}${form.contactOrg}`)) add("contactFirstName", "Enter a contact name or organization.", true);
      if (form.contactEmail && !isValidEmail(clean(form.contactEmail))) add("contactEmail", "Enter a valid contact email address.");
      if (form.contactWebsite && !isValidUrl(clean(form.contactWebsite))) add("contactWebsite", "Enter a valid contact website URL.");
      break;
    case "location":
      for (const [field, limit] of [["latitude", 90], ["longitude", 180]] as const) {
        const value = clean(form[field]);
        if (!value) add(field, `Enter ${field}.`, true);
        else if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || Math.abs(Number(value)) > limit) {
          add(field, `Enter valid coordinates. Use a decimal ${field} between −${limit} and ${limit}.`);
        }
      }
      break;
    case "event": {
      if (!clean(form.eventTitle)) add("eventTitle", "Enter an event title.", true);
      const validStart = isLocalCalendarDate(form.eventStart);
      if (!form.eventStart) add("eventStart", "Enter an event start date and time.", true);
      else if (!validStart) add("eventStart", "Enter a valid local start date and time without a time zone.");
      if (form.eventEnd) {
        if (!isLocalCalendarDate(form.eventEnd)) add("eventEnd", "Enter a valid local end date and time without a time zone.");
        else if (validStart && formatCalendarDate(form.eventEnd) <= formatCalendarDate(form.eventStart)) add("eventEnd", "Event end must be after the start time.");
      }
      break;
    }
  }

  return issues;
}

export function validateQRForm(form: QRFormState): string[] {
  return getQRFormIssues(form).map((issue) => issue.message);
}
