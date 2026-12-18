import { describe, expect, it } from "vitest";

import {
  parseExplorerAdminContentSource,
  parseExplorerPublicContentSource,
} from "./explorerContentSource";

describe("Explorer content source configuration", () => {
  it("defaults public reads to JSON and admin reads and writes to database", () => {
    expect(parseExplorerPublicContentSource(undefined)).toBe("json");
    expect(parseExplorerPublicContentSource(" ")).toBe("json");
    expect(parseExplorerAdminContentSource(undefined)).toBe("database");
    expect(parseExplorerAdminContentSource("")).toBe("database");
  });

  it("normalizes supported values", () => {
    expect(parseExplorerPublicContentSource(" JSON ")).toBe("json");
    expect(parseExplorerPublicContentSource(" DATABASE ")).toBe("database");
    expect(parseExplorerAdminContentSource(" GitHub ")).toBe("github");
  });

  it("rejects unsupported values", () => {
    expect(() => parseExplorerPublicContentSource("filesystem")).toThrow(
      "Unsupported EXPLORER_CONTENT_SOURCE: filesystem",
    );
    expect(() => parseExplorerAdminContentSource("json")).toThrow(
      "Unsupported EXPLORER_ADMIN_CONTENT_SOURCE: json",
    );
  });
});
