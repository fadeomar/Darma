import JSZip from "jszip";
import { describe, expect, it, vi } from "vitest";

import { parseCodePenUrl } from "./codepen";
import { parseGitHubUrl, readGitHubProject } from "./github";
import { detectLicense, findEntryPages, planImport } from "./planImport";
import { ImportError, readZip, ZIP_LIMITS } from "./readZip";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

async function zip(files: Record<string, string | Uint8Array>, options: JSZip.JSZipGeneratorOptions<"uint8array"> = { type: "uint8array" }) {
  const archive = new JSZip();
  for (const [path, content] of Object.entries(files)) archive.file(path, content, { createFolders: false });
  return archive.generateAsync({ ...options, type: "uint8array" });
}

/** Rewrites a stored name in place, which is how a hostile archive is made. */
function rename(bytes: Uint8Array, from: string, to: string): Uint8Array {
  expect(to).toHaveLength(from.length);
  const copy = Buffer.from(bytes);
  for (let at = copy.indexOf(from); at >= 0; at = copy.indexOf(from, at + 1)) copy.write(to, at, "latin1");
  return new Uint8Array(copy);
}

describe("readZip", () => {
  it.each([["../../evil.js"], ["/absolute/x.js"], ["C:/windows/a.js"], ["a\\..\\..\\b.js"]])("refuses an archive containing %s", async (path) => {
    const placeholder = "p".repeat(path.length - 3) + ".js";
    const archive = rename(await zip({ "index.html": "<p>", [placeholder]: "x" }), placeholder, path);
    await expect(readZip(archive)).rejects.toThrow(/unsafe file path/);
  });

  it("stops a file that expands far past its archive size", async () => {
    const bomb = await zip({ "index.html": "<p>", "bomb.txt": new Uint8Array(40 * 1024 * 1024).fill(65) }, { type: "uint8array", compression: "DEFLATE" });
    expect(bomb.byteLength).toBeLessThan(200 * 1024);
    const { files, skipped } = await readZip(bomb);
    expect(files.map((file) => file.path)).toEqual(["index.html"]);
    expect(skipped[0]).toMatchObject({ path: "bomb.txt" });
  });

  it("stops many files that expand past the total limit", async () => {
    const files = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`${i}.txt`, new Uint8Array(2.5 * 1024 * 1024).fill(65)]));
    await expect(readZip(await zip(files, { type: "uint8array", compression: "DEFLATE" }))).rejects.toThrow(/expands to more than/);
  });

  it("limits the number of items and the archive size, and explains damage", async () => {
    await expect(readZip(await zip(Object.fromEntries(Array.from({ length: ZIP_LIMITS.maxEntries + 1 }, (_, i) => [`${i}.txt`, "x"]))))).rejects.toThrow(/items/);
    await expect(readZip(new Uint8Array(ZIP_LIMITS.maxArchiveBytes + 1))).rejects.toThrow(/larger than/);
    await expect(readZip(new TextEncoder().encode("not a zip"))).rejects.toBeInstanceOf(ImportError);
  });

  it("leaves out unsupported files and says so", async () => {
    const { files, skipped } = await readZip(await zip({ "index.html": "<p>", "run.exe": "MZ", "__MACOSX/x.png": "x", ".git/config": "x" }));
    expect(files).toHaveLength(1);
    expect(skipped.map((file) => file.path)).toEqual(["run.exe"]);
  });
});

describe("planImport", () => {
  const load = async (files: Record<string, string | Uint8Array>) => readZip(await zip(files));

  it("moves one stylesheet and script into the editor and keeps assets", async () => {
    const set = await load({
      "site/index.html": '<!doctype html><html><head><title>Snake</title><link rel="stylesheet" href="css/style.css"></head><body><img src="/images/a.png"><script src="script.js"></script></body></html>',
      "site/css/style.css": "body{background:url(../images/a.png)}",
      "site/script.js": "let a = 1",
      "site/images/a.png": PNG,
      "other/b.png": PNG,
    });
    const plan = planImport(set, "site/index.html", "fallback");
    expect(plan.title).toBe("Snake");
    expect(plan.source.css).toBe("body{background:url(images/a.png)}");
    expect(plan.source.js).toBe("let a = 1");
    expect(plan.source.html).toContain('src="images/a.png"');
    expect(plan.source.html).not.toMatch(/<script|<link/);
    expect(plan.assets.map((file) => file.path)).toEqual(["images/a.png"]);
    expect(plan.skipped.map((file) => file.path)).toEqual(["other/b.png"]);
  });

  it("keeps several scripts as files so their order survives", async () => {
    const plan = planImport(await load({ "index.html": '<script src="a.js"></script><script src="b.js"></script>', "a.js": "1", "b.js": "2" }), "index.html", "Two");
    expect(plan.source.js).toBe("");
    expect(plan.assets).toHaveLength(2);
    expect(plan.title).toBe("Two");
  });

  it("prefers the working page of a CodePen export and reads its credit", async () => {
    const set = await load({
      "pen/README.md": "# Pen\nOriginal URL: [https://codepen.io/jane/pen/abcDEF](https://codepen.io/jane/pen/abcDEF).",
      "pen/LICENSE.txt": "Copyright (c) 2026 Jane\nPermission is hereby granted, free of charge, to any person",
      "pen/src/index.html": "<p>src</p>",
      "pen/dist/index.html": "<p>dist</p>",
    });
    expect(findEntryPages(set.files)).toEqual(["pen/dist/index.html", "pen/src/index.html"]);
    expect(planImport(set, "pen/dist/index.html", "Pen").attribution).toMatchObject({ origin: "third-party", author: "jane", license: "MIT", sourceUrl: "https://codepen.io/jane/pen/abcDEF" });
  });

  it("explains projects that need building", async () => {
    const set = await load({ "index.html": '<script type="module" src="/src/main.tsx"></script>', "package.json": "{}" });
    expect(() => planImport(set, "index.html", "x")).toThrow(/build step/);
  });

  it("does not guess at an unfamiliar licence", () => {
    expect(detectLicense("All rights reserved")).toBe("unknown");
    expect(detectLicense("")).toBe("");
  });
});

describe("links", () => {
  it("only accepts real CodePen addresses", () => {
    expect(parseCodePenUrl("https://codepen.io/jane/full/abcDEF?x=1")).toEqual({ author: "jane", url: "https://codepen.io/jane/pen/abcDEF" });
    for (const url of ["http://codepen.io/a/pen/b", "https://codepen.io.evil.test/a/pen/b", "https://codepen.io/a", "javascript:alert(1)", "x"]) expect(parseCodePenUrl(url), url).toBeNull();
  });

  it("only accepts real GitHub addresses", () => {
    expect(parseGitHubUrl("https://github.com/a/b.git")).toEqual({ owner: "a", repo: "b", ref: null, folder: "" });
    expect(parseGitHubUrl("https://github.com/a/b/tree/main/my%20app/x")).toEqual({ owner: "a", repo: "b", ref: "main", folder: "my app/x/" });
    for (const url of ["http://169.254.169.254/latest", "https://github.com@evil.test/a/b", "https://github.com/a", "https://github.com/a/b/issues", "file:///etc/passwd"]) expect(parseGitHubUrl(url), url).toBeNull();
  });

  it("reads one folder, without credentials, and reports limits plainly", async () => {
    const tree = [{ path: "app/index.html", type: "blob", size: 3 }, { path: "app/x.exe", type: "blob", size: 3 }, { path: "app/link.js", type: "blob", mode: "120000" }, { path: "elsewhere.js", type: "blob", size: 1 }, { path: "LICENSE", type: "blob", size: 1 }];
    const fetcher = vi.fn(async (url: string) =>
      url.includes("/git/trees/") ? Response.json({ tree }) : url.startsWith("https://api.github.com") ? Response.json({ default_branch: "main", license: { spdx_id: "MIT" } }) : new Response("<p>"),
    );
    const result = await readGitHubProject(parseGitHubUrl("https://github.com/a/b/tree/main/app"), fetcher as unknown as typeof fetch);
    expect(result.files.map((file) => file.path)).toEqual(["app/index.html", "LICENSE"]);
    expect(result.license).toBe("MIT");
    expect(fetcher.mock.calls.every(([url, init]: unknown[]) => /^https:\/\/(api\.github|raw\.githubusercontent)\.com\//.test(url as string) && (init as RequestInit).credentials === "omit")).toBe(true);

    const limited = vi.fn(async () => new Response("", { status: 403 })) as unknown as typeof fetch;
    await expect(readGitHubProject(parseGitHubUrl("https://github.com/a/b"), limited)).rejects.toThrow(/ZIP/);
  });
});
