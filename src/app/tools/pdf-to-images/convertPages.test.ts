import JSZip from "jszip";
import { expect, it } from "vitest";
import { baseName, zipFiles } from "@/features/pdf/output";
import { imageName } from "./convertPages";

it("names images after the PDF", () => {
  expect(baseName("Annual Report.PDF")).toBe("annual-report");
  expect(baseName("دليل الحديقة.pdf")).toBe("دليل-الحديقة");
  expect(baseName("???.pdf")).toBe("pdf");
  expect(Array.from(baseName(`${"ا".repeat(200)}.pdf`))).toHaveLength(60);
});

it("numbers images so they sort in page order", () => {
  const names = [1, 2, 10, 100].map((page) => imageName("a", page, 120, "png"));
  expect(names).toEqual(["a-page-001.png", "a-page-002.png", "a-page-010.png", "a-page-100.png"]);
  expect([...names].sort()).toEqual(names);
});

it("puts Arabic names and exact bytes in the ZIP", async () => {
  const image = (page: number) => ({ name: imageName("دليل", page, 2, "jpg"), blob: new Blob([`image ${page}`]) });
  const zip = await JSZip.loadAsync(await (await zipFiles([image(1), image(2)])).arrayBuffer());
  expect(Object.keys(zip.files)).toEqual(["دليل-page-1.jpg", "دليل-page-2.jpg"]);
  expect(await zip.file("دليل-page-2.jpg")!.async("string")).toBe("image 2");
});
