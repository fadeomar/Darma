import { describe, expect, it } from "vitest";
import { parseSubtitles, retime, writeSubtitles } from "./subtitles";

describe("subtitle conversion", () => {
  it("reads BOM and CRLF, preserves Unicode, line breaks, internal whitespace and overlapping cues", () => {
    const source = "\uFEFF1\r\n00:00:01,000 --> 00:00:04,000\r\nمرحبًا\r\nBonjour 👋\r\n\r\n2\r\n00:00:03,500 --> 00:00:06,000\r\nLast  cue  \r\n";
    const srt = parseSubtitles(source);
    const vtt = writeSubtitles(srt.cues, "vtt");
    expect(vtt).toContain("مرحبًا\nBonjour 👋");
    expect(vtt).toContain("Last  cue  \n");
    expect(parseSubtitles(vtt).cues.map(({ start, end, text }) => ({ start, end, text }))).toEqual(srt.cues);
  });

  it("preserves VTT cue settings and IDs, and counts discarded metadata blocks", () => {
    const parsed = parseSubtitles("WEBVTT\nLanguage: en\n\nNOTE hello\n\nscene-a\n00:01.000 --> 00:02.000 align:start\nText");
    expect(parsed.omittedBlocks).toBe(2);
    expect(writeSubtitles(parsed.cues, "vtt")).toContain("scene-a\n00:00:01.000 --> 00:00:02.000 align:start");
    expect(writeSubtitles(parsed.cues, "srt")).toBe("1\n00:00:01,000 --> 00:00:02,000\nText\n");
  });

  it.each([
    ["", /Paste/],
    ["WEBVTT\n\nNOTE only", /any subtitle cues/],
    ["1\n00:62:00,000 --> 01:00:03,000\nText", /invalid timestamp/],
    ["1\n00:00:02,000 --> 00:00:01,000\nText", /does not follow/],
    ["1\n00:00:01,000 --> 00:00:02,000", /missing subtitle text/],
    ["WEBVTT\n00:01.000 --> 00:02.000\nText", /blank line/],
    ["1\n00:00:03,000 --> 00:00:04,000\nOkay\n\n2\nwrong --> 00:00:07,000\nBad", /Block 2/],
  ] as const)("rejects malformed or empty input", (input, expected) => {
    expect(() => parseSubtitles(input)).toThrow(expected);
  });

  it("scales before shifting and accounts for trimmed and lost cues", () => {
    const result = retime([
      { start: 0, end: 50, text: "Gone" },
      { start: 100, end: 400, text: "Clipped" },
      { start: 1001, end: 2000, text: "Kept" },
    ], -201, 1.5);
    expect(result).toEqual({
      cues: [{ start: 0, end: 399, text: "Clipped" }, { start: 1301, end: 2799, text: "Kept" }],
      clipped: 1,
      dropped: 1,
    });
    expect(() => retime([{ start: 1, end: 2, text: "Gone" }], -100, 1)).toThrow(/no cues/);
  });
});

it("keeps speaker names and readable text when WebVTT markup has no SRT equivalent", () => {
  const { cues, format } = parseSubtitles("WEBVTT\n\n00:01.000 --> 00:02.000\n<v Speaker One><i>Tea</i> &amp; <c.loud>cake</c></v>\n");
  expect(writeSubtitles(cues, "srt", format)).toContain("\nSpeaker One: <i>Tea</i> & cake\n");
});

it("escapes SRT text that WebVTT players would otherwise hide", () => {
  const { cues, format } = parseSubtitles("1\n00:00:01,000 --> 00:00:02,000\n<b>I</b> <3 <font color=\"red\">tea</font> & cake\n");
  expect(writeSubtitles(cues, "vtt", format)).toContain("\n<b>I</b> &lt;3 tea &amp; cake\n");
});
