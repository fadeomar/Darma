import { expect, it } from "vitest";
import { getToolRegistry, getPublicTools } from "@/features/tools";
import { findServices, PDF_GROUPS } from "./services";

const services = PDF_GROUPS.flatMap((group) => group.services);

it("lists only finished tools, and every PDF tool", () => {
  const ready = new Set(getPublicTools().map((tool) => tool.id));
  expect(services.filter((service) => !ready.has(service.tool))).toEqual([]);
  const listed = new Set(services.map((service) => service.tool));
  expect(getToolRegistry().list().filter((tool) => tool.tags.includes("pdf") && !listed.has(tool.id)).map((tool) => tool.id)).toEqual([]);
});

it("finds services by everyday words", () => {
  const titles = (query: string) => findServices(query).flatMap((group) => group.services.map((service) => service.title));
  expect(titles("spreadsheet")).toEqual([]);
  expect(titles("smaller")).toContain("Compress PDF");
  expect(titles("join pdf")).toEqual(["Merge PDFs"]);
  expect(titles("jpg")).toEqual(["PDF to images", "Images to PDF"]);
  expect(titles("  ")).toHaveLength(services.length);
});
