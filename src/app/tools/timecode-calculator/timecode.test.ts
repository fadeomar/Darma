import { describe, expect, it } from "vitest";
import { formatTimecode, parseTimecode, rates } from "./timecode";

const df30 = rates[4];
const df60 = rates[8];

describe("timecode", () => {
  it.each([
    [df30, 1800, "00:01:00;02"],
    [df30, 17982, "00:10:00;00"],
    [df30, 107892, "01:00:00;00"],
    [df60, 3600, "00:01:00;04"],
    [df60, 35964, "00:10:00;00"],
    [df60, 215784, "01:00:00;00"],
    [rates[0], 86400, "01:00:00:00"],
    [rates[3], 108000, "01:00:00:00"],
    [df30, -1800, "-00:01:00;02"],
  ] as const)("maps rate %j and frame count %s to %s", (rate, frames, label) => {
    expect(formatTimecode(frames, rate)).toBe(label);
    expect(parseTimecode(label, rate)).toBe(frames);
  });

  it("matches frame labels from independent enumeration across ten minutes", () => {
    for (const rate of [df30, df60]) {
      let count = 0;
      for (let minute = 0; minute < 11; minute++) {
        for (let second = 0; second < 60; second++) {
          const first = minute % 10 && second === 0 ? rate.drop : 0;
          for (let frame = first; frame < rate.nominal; frame++) {
            if (second === 0 || frame === 0) {
              const pad = (number: number) => String(number).padStart(2, "0");
              expect(formatTimecode(count, rate)).toBe(`00:${pad(minute)}:${pad(second)};${pad(frame)}`);
            }
            count++;
          }
        }
      }
    }
  });

  it("rejects skipped labels, delimiter mismatches and out-of-range values", () => {
    expect(() => parseTimecode("00:01:00;01", df30)).toThrow(/skipped/);
    expect(() => parseTimecode("00:01:00:02", df30)).toThrow(/semicolon/);
    expect(() => parseTimecode("00:00:99:00", rates[1])).toThrow(/59/);
    expect(() => parseTimecode("100000001", df30)).toThrow(/100,000,000/);
    expect(parseTimecode("-00:00:00;00", df30)).toBe(0);
  });
});
