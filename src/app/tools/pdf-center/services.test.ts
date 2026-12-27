import { expect, it } from "vitest";
import { getPublicTools } from "@/features/tools";
import { PDF_TASKS } from "../pdf-page-organizer/pdfTasks";
import { findServices, PDF_GROUPS } from "./services";

const services = PDF_GROUPS.flatMap((group) => group.services);

it("lists only finished tools, and every PDF tool", () => {
  const ready = new Set(getPublicTools().map((tool) => tool.id));
  expect(services.filter((service) => !ready.has(service.tool))).toEqual([]);
  const listed = new Set(services.map((service) => service.tool));
  expect(getPublicTools().filter((tool) => tool.tags.includes("pdf") && !listed.has(tool.id)).map((tool) => tool.id)).toEqual([]);
});

it("finds services by everyday words", () => {
  const titles = (query: string) => findServices(query).flatMap((group) => group.services.map((service) => service.title));
  expect(titles("powerpoint")).toEqual([]);
  expect(titles("spreadsheet")).toEqual(["PDF tables to Excel", "Excel table to PDF"]);
  expect(titles("pdf to word")).toContain("PDF text to Word");
  expect(titles("remove password")).toEqual(["Unlock PDF"]);
  expect(titles("smaller")).toContain("Compress PDF");
  expect(titles("join pdf")).toEqual(["Merge PDFs"]);
  expect(titles("jpg")).toEqual(["PDF to images", "Extract images", "Images to PDF", "Image to text"]);
  expect(titles("  ")).toHaveLength(services.length);
});

it("opens PDF Studio at tasks it knows, and lists nothing that is held back", () => {
  const tasks = new Set<string>(PDF_TASKS.map((task) => task.id));
  expect(services.filter((service) => service.task && !tasks.has(service.task))).toEqual([]);
  expect(services.filter((service) => service.tool === "pdf-page-organizer").every((service) => service.task)).toBe(true);
  // Redaction needs an outside review first.
  expect(services.some((service) => service.tool === "redact-pdf")).toBe(false);
});
