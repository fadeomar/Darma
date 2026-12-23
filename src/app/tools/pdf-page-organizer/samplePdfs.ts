import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

async function makeSample(title: string, descriptions: string[]) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  descriptions.forEach((description, index) => {
    const page = pdf.addPage([420, 540]);
    page.drawRectangle({ x: 36, y: 428, width: 348, height: 72, color: rgb(0.96, 0.92, 0.86) });
    page.drawText(title, { x: 52, y: 455, size: 25, font: bold, color: rgb(0.24, 0.15, 0.1) });
    page.drawText(description, { x: 36, y: 382, size: 16, font });
    page.drawText(`Sample only | Page ${index + 1}`, { x: 36, y: 36, size: 12, font });
  });
  return new File([new Uint8Array(await pdf.save())], `Sample ${title}.pdf`, { type: "application/pdf" });
}

export function createSamplePdfs() {
  return Promise.all([
    makeSample("Invoice", ["Order summary", "Line items"]),
    makeSample("Receipts", ["Payment receipt", "Delivery receipt"]),
  ]);
}
