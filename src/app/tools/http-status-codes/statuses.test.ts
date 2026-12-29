import { expect, it } from "vitest";
import { findStatuses, statuses } from "./statuses";

it("has one complete entry for each code", () => {
  expect(new Set(statuses.map(({ code }) => code)).size).toBe(63);
  for (const status of statuses) {
    expect(status.meaning, String(status.code)).toMatch(/\.$/);
    expect(status.next, String(status.code)).toMatch(/\.$/);
    expect(status.url).toMatch(/^https:\/\/www\.rfc-editor\.org\/rfc\/rfc\d{4}\.html#section-\d+(\.\d+)*$/);
  }
});

it("finds codes by number, group and words", () => {
  const codes = (query: string, group = 0) => findStatuses(query, group).map(({ code }) => code);
  expect(codes("404")).toEqual([404]);
  expect(codes("50")).toContain(502);
  expect(codes("5xx")).toEqual(codes("", 5));
  expect(codes("sign in")).toEqual(expect.arrayContaining([401, 407, 511]));
  expect(codes("timeout", 4)).toEqual([408]);
  expect(codes("nothing like this")).toEqual([]);
});
