import { describe, expect, it } from "vitest";
import { DEFAULT_QR_FORM, QR_PRESETS, buildQRPayload, getQRFormIssues, suggestHttpsUrl, validateQRForm } from "./qr";

describe("buildQRPayload", () => {
  it("builds URL payloads", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "url", url: "https://example.com/menu" })).toBe("https://example.com/menu");
  });

  it("builds WhatsApp payloads", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "whatsapp", whatsappPhone: "+1 (555) 123-4567", whatsappMessage: "Hello there" })).toBe("https://wa.me/15551234567?text=Hello%20there");
  });

  it("builds email payloads", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "email", emailTo: "hi@example.com", emailSubject: "Hello", emailBody: "Body text" })).toBe("mailto:hi@example.com?subject=Hello&body=Body%20text");
  });

  it("builds WiFi payloads", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "wifi", wifiSsid: "Guest;WiFi", wifiPassword: "pass:word", wifiEncryption: "WPA" })).toBe("WIFI:T:WPA;S:Guest\\;WiFi;P:pass\\:word;;");
  });

  it("builds vCard payloads", () => {
    const payload = buildQRPayload({
      ...DEFAULT_QR_FORM,
      type: "vcard",
      contactFirstName: "Ada",
      contactLastName: "Lovelace",
      contactOrg: "Analytical Engines",
      contactEmail: "ada@example.com",
    });

    expect(payload).toContain("BEGIN:VCARD");
    expect(payload).toContain("FN:Ada Lovelace");
    expect(payload).toContain("ORG:Analytical Engines");
    expect(payload).toContain("EMAIL:ada@example.com");
  });

  it("builds SMS payloads", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "sms", smsPhone: "+1 555 123 4567", smsMessage: "Meet me here" })).toBe("SMSTO:+15551234567:Meet me here");
  });
});

describe("QR encoding edge cases", () => {
  it("escapes mailto separators and encodes UTF-8 and line breaks", () => {
    const payload = buildQRPayload({ ...DEFAULT_QR_FORM, type: "email", emailTo: "a+b@example.com", emailSubject: "A & B?", emailBody: "one\ntwo+" });
    expect(payload).toBe("mailto:a%2Bb@example.com?subject=A%20%26%20B%3F&body=one%0D%0Atwo%2B");
  });

  it("keeps literal SMS delimiters in the message body", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "sms", smsPhone: "+1 (202) 555-0147", smsMessage: "أهلاً: 50% + 1" }))
      .toBe("SMSTO:+12025550147:أهلاً: 50% + 1");
  });

  it("preserves WiFi credential whitespace and escapes reserved separators", () => {
    expect(buildQRPayload({ ...DEFAULT_QR_FORM, type: "wifi", wifiSsid: ' X,:";', wifiPassword: " pass\\ ", wifiHidden: true }))
      .toBe('WIFI:T:WPA;S: X\\,\\:\\"\\;;P: pass\\\\ ;H:true;;');
  });

  it("escapes contact CRLF and delimiters inside vCard fields", () => {
    const value = buildQRPayload({ ...DEFAULT_QR_FORM, type: "vcard", contactFirstName: "Sam", contactAddress: "A; B, C\r\nD" });
    expect(value).toContain("ADR:;;A\\; B\\, C\\nD;;;;\r\nEND:VCARD");
  });

  it("encodes WhatsApp spaces, plus signs and Arabic so the chat shows them as typed", () => {
    const value = buildQRPayload({ ...DEFAULT_QR_FORM, type: "whatsapp", whatsappPhone: "+12025550147", whatsappMessage: "1 + 1 & أهلا\nok" });
    expect(value).not.toContain("+");
    expect(new URL(value).searchParams.get("text")).toBe("1 + 1 & أهلا\nok");
  });

  it("keeps vCard web addresses unescaped and trims contact details", () => {
    const value = buildQRPayload({ ...DEFAULT_QR_FORM, type: "vcard", contactFirstName: "Sam", contactEmail: " sam@example.com ", contactWebsite: " https://example.com/a,b;c " });
    expect(value).toContain("EMAIL:sam@example.com\r\n");
    expect(value).toContain("URL:https://example.com/a,b;c\r\n");
  });

  it("outputs calendar seconds and escapes CRLF without using the browser timezone", () => {
    const value = buildQRPayload({ ...DEFAULT_QR_FORM, type: "event", eventTitle: "Meet", eventStart: "2030-03-31T02:30", eventDescription: "A\r\nB" });
    expect(value).toContain("DTSTART:20300331T023000\r\nDESCRIPTION:A\\nB");
  });
});

describe("suggestHttpsUrl", () => {
  it.each([
    ["example.com", "https://example.com"],
    [" www.example.com/menu?a=1 ", "https://www.example.com/menu?a=1"],
    ["example.com:8080/a", "https://example.com:8080/a"],
    ["مثال.com", "https://مثال.com"],
  ])("offers https for %s", (value, expected) => {
    expect(suggestHttpsUrl(value)).toBe(expected);
  });

  it.each(["", "broken", "3.14", "hello world.com", "me@example.com", "mailto:me@example.com", "javascript:alert(1)", "https://example.com", "ftp://example.com"])("makes no offer for %s", (value) => {
    expect(suggestHttpsUrl(value)).toBe("");
  });
});

describe("validateQRForm", () => {
  it("requires complete HTTP(S) URLs", () => {
    expect(validateQRForm({ ...DEFAULT_QR_FORM, type: "url", url: "example.com" })).toContain(
      "Use a full URL starting with http:// or https://.",
    );
  });

  it("explains spaces in an otherwise complete URL", () => {
    expect(validateQRForm({ ...DEFAULT_QR_FORM, type: "url", url: "https://exa mple.com" })).toEqual(["Remove the spaces from the URL."]);
  });

  it("validates coordinate ranges", () => {
    expect(getQRFormIssues({ ...DEFAULT_QR_FORM, type: "location", latitude: "95", longitude: "20" })[0]).toMatchObject({ field: "latitude", message: expect.stringContaining("Enter valid coordinates.") });
  });

  it("requires event end times to be after the start", () => {
    expect(
      validateQRForm({
        ...DEFAULT_QR_FORM,
        type: "event",
        eventTitle: "Launch",
        eventStart: "2026-07-14T18:00",
        eventEnd: "2026-07-14T17:00",
      }),
    ).toContain("Event end must be after the start time.");
  });

  it("leaves capacity checks to the encoder for otherwise valid long payloads", () => {
    expect(validateQRForm({ ...DEFAULT_QR_FORM, type: "text", text: "x".repeat(1801) })).toEqual([]);
  });

  it.each(["+", "abc123", "123+456", "0012025550147", "123"])("rejects invalid WhatsApp destination %s", (number) => {
    expect(getQRFormIssues({ ...DEFAULT_QR_FORM, type: "whatsapp", whatsappPhone: number })[0]?.field).toBe("whatsappPhone");
  });

  it.each(["2030-02-30T09:00", "2030-02-28T09:00Z", "2030-02-28T09:00+03:00", "bad"])("rejects an invalid start even without an end: %s", (eventStart) => {
    expect(getQRFormIssues({ ...DEFAULT_QR_FORM, type: "event", eventTitle: "Example event", eventStart })[0]?.field).toBe("eventStart");
  });

  it("checks empty and hexadecimal coordinate inputs individually", () => {
    expect(getQRFormIssues({ ...DEFAULT_QR_FORM, type: "location", latitude: " ", longitude: "0x20" }).map(({ field }) => field))
      .toEqual(["latitude", "longitude"]);
  });

  it.each(QR_PRESETS.map(({ title, values }) => ({ title, values })))("validates the $title preset", ({ values }) => {
    expect(validateQRForm({ ...DEFAULT_QR_FORM, ...values })).toEqual([]);
  });
});
