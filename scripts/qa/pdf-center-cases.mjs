// Browser cases for the second set of PDF tools. Run through pdf-center.mjs.
// Each file that a tool makes is opened again and checked.
import assert from "node:assert/strict";
import JSZip from "jszip";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { degrees, PDFDocument, PDFName, rgb } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const EN = ["Community garden guide", "The garden opens every day at nine.", "Please bring gloves and a water bottle."];
const AR = ["دليل الحديقة المجتمعية", "تفتح الحديقة كل يوم في التاسعة", "يرجى إحضار قفازات وزجاجة ماء", "العنوان: شارع النخيل، بناية رقم 12", "شكرا لكم على دعمكم المستمر للمشروع"];
/** Share of characters that are wrong. */
function errors(wanted, found) {
  let row = Array.from({ length: found.length + 1 }, (_, at) => at);
  for (let i = 1; i <= wanted.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= found.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (wanted[i - 1] === found[j - 1] ? 0 : 1));
    row = next;
  }
  return row[found.length] / wanted.length;
}
GlobalFonts.registerFromPath("public/fonts/pdf/NotoSans-Regular.ttf", "QaLatin");
GlobalFonts.registerFromPath("public/fonts/pdf/NotoSansArabic-Regular.ttf", "QaArabic");

/** A picture of printed text, like a scan. */
function scan(lines, { arabic = false, width = 1240, height = 1754, type = "image/jpeg" } = {}) {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fbfaf6";
  context.fillRect(0, 0, width, height);
  context.fillStyle = "#1c1c1c";
  context.direction = arabic ? "rtl" : "ltr";
  context.textAlign = arabic ? "right" : "left";
  lines.forEach((line, at) => {
    context.font = `${at ? 34 : 54}px ${arabic ? "QaArabic" : "QaLatin"}`;
    context.fillText(line, arabic ? width - 120 : 120, 200 + at * 90);
  });
  return canvas.toBuffer(type, 90);
}
async function scanPdf(sets) {
  const pdf = await PDFDocument.create();
  for (const { lines, arabic, turn = 0 } of sets) {
    const page = pdf.addPage([595, 842]);
    page.drawImage(await pdf.embedJpg(scan(lines, { arabic })), { x: 0, y: 0, width: 595, height: 842 });
    page.setRotation(degrees(turn));
  }
  return Buffer.from(await pdf.save());
}
async function formPdf() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont("Helvetica");
  const page = pdf.addPage([420, 540]);
  page.drawText("Your name", { x: 40, y: 470, size: 12, font });
  const form = pdf.getForm();
  const name = form.createTextField("fullName");
  name.enableRequired();
  name.addToPage(page, { x: 40, y: 430, width: 240, height: 26 });
  const notes = form.createTextField("notes");
  notes.enableMultiline();
  notes.addToPage(page, { x: 40, y: 320, width: 240, height: 80 });
  form.createCheckBox("agree").addToPage(page, { x: 40, y: 280, width: 16, height: 16 });
  const way = form.createRadioGroup("contact");
  way.addOptionToPage("Email", page, { x: 40, y: 240, width: 16, height: 16 });
  way.addOptionToPage("Post", page, { x: 80, y: 240, width: 16, height: 16 });
  return Buffer.from(await pdf.save());
}
async function tablePdf() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont("Helvetica");
  const page = pdf.addPage([595, 842]);
  [["Item", "Quantity", "Price"], ["Seed trays", "12", "4.50"], ["Compost", "9", "1,250.00"], ["Gloves", "3", "=1+1"]].forEach((row, y) => row.forEach((text, x) => page.drawText(text, { x: [60, 260, 400][x], y: 700 - y * 20, size: 11, font })));
  return Buffer.from(await pdf.save());
}
async function blankish() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont("Helvetica");
  for (let at = 1; at <= 5; at += 1) {
    const page = pdf.addPage([420, 540]);
    if (at === 2) continue;
    if (at === 4) page.drawRectangle({ x: 200, y: 200, width: 6, height: 6, color: rgb(0.6, 0.6, 0.6) });
    else page.drawText(`Body ${at} has several words on it`, { x: 40, y: 270, size: 18, font });
  }
  return Buffer.from(await pdf.save());
}
const zipOf = async (files) => { const zip = new JSZip(); for (const [name, text] of Object.entries(files)) zip.file(name, text); return zip.generateAsync({ type: "nodebuffer" }); };
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const docx = () => {
  const p = (text, style = "") => `<w:p><w:pPr>${style}</w:pPr><w:r><w:t>${text}</w:t></w:r></w:p>`;
  return zipOf({
    "word/document.xml": `${HEAD}<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${p("Garden report", '<w:pStyle w:val="Heading1"/>')}${p("SECRET-QZX-90817 opens at nine.")}<w:tbl><w:tr><w:tc>${p("Day")}</w:tc><w:tc>${p("Hours")}</w:tc></w:tr><w:tr><w:tc>${p("Monday")}</w:tc><w:tc>${p("9 to 5")}</w:tc></w:tr></w:tbl>${p("الحديقة مفتوحة")}</w:body></w:document>`,
    "word/styles.xml": `${HEAD}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style></w:styles>`,
  });
};
const xlsx = () => {
  const main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  const text = (ref, value) => `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
  return zipOf({
    "xl/workbook.xml": `${HEAD}<workbook ${main} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Prices" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="x/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/styles.xml": `${HEAD}<styleSheet ${main}><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;£&quot;#,##0.00"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="14"/></cellXfs></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${HEAD}<worksheet ${main}><sheetData><row r="1">${text("A1", "Item")}${text("B1", "Price")}${text("C1", "From")}</row>${Array.from({ length: 80 }, (_, at) => `<row r="${at + 2}">${text(`A${at + 2}`, `Thing ${at + 1}`)}<c r="B${at + 2}" s="1"><v>${1000 + at}.5</v></c><c r="C${at + 2}" s="2"><v>${45292 + at}</v></c></row>`).join("")}</sheetData></worksheet>`,
  });
};
/** Attachments, bookmarks and Arabic, for the reader and the attachments tool. */
async function richPdf(MARKER) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont("Helvetica");
  for (let at = 1; at <= 4; at += 1) pdf.addPage([420, 540]).drawText(at === 3 ? "The warranty lasts two years" : `Chapter text ${at}`, { x: 40, y: 400, size: 16, font });
  const outline = pdf.context.nextRef();
  const [first, second] = [pdf.context.nextRef(), pdf.context.nextRef()];
  pdf.context.assign(first, pdf.context.obj({ Title: pdf.context.obj([]) && (await import("pdf-lib")).PDFHexString.fromText("Start"), Parent: outline, Next: second, Dest: [pdf.getPage(0).ref, "Fit"] }));
  pdf.context.assign(second, pdf.context.obj({ Title: (await import("pdf-lib")).PDFHexString.fromText("الضمان"), Parent: outline, Prev: first, Dest: [pdf.getPage(2).ref, "Fit"] }));
  pdf.context.assign(outline, pdf.context.obj({ Type: "Outlines", First: first, Last: second, Count: 2 }));
  pdf.catalog.set(PDFName.of("Outlines"), outline);
  await pdf.attach(new TextEncoder().encode(MARKER), "data.csv", { mimeType: "text/csv" });
  await pdf.attach(new TextEncoder().encode("run"), "setup.exe", { mimeType: "application/octet-stream" });
  return Buffer.from(await pdf.save());
}

export function addMoreCases(tools) {
  const { add, open, picker, alert, submit, finish, result, save, saveOne, saveZip, readPdf, photo, look, near, axe, overflow, file, sample, report, mixed, MARKER, ORIGIN, DESKTOP } = tools;
  const form = (page) => page.getByRole("form").first();
  const button = (page, name) => page.getByRole("button", { name, ...(typeof name === "string" ? { exact: true } : {}) });
  const drag = async (page, box, [x1, y1], [x2, y2]) => {
    const at = ([x, y]) => [box.x + box.width * x, box.y + box.height * y];
    await page.mouse.move(...at([x1, y1]));
    await page.mouse.down();
    await page.mouse.move(...at([(x1 + x2) / 2, (y1 + y2) / 2]), { steps: 4 });
    await page.mouse.move(...at([x2, y2]), { steps: 4 });
    await page.mouse.up();
  };
  const pageBox = async (page) => {
    const layer = page.locator("[data-mark-layer]");
    await layer.waitFor();
    await layer.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    return layer.boundingBox();
  };

  add("NEW-crop", async (page) => {
    await open(page, "crop-pdf", mixed);
    await submit(page);
    await alert(page).filter({ hasText: "Move the edges" }).waitFor();
    await page.getByRole("spinbutton", { name: "Top" }).fill("30");
    await page.getByRole("spinbutton", { name: "Left" }).fill("30");
    await finish(page);
    const { bytes, name } = await saveOne(page);
    assert.equal(name, "mixed-cropped.pdf");
    const cut = 30 * 72 / 25.4;
    assert.deepEqual((await readPdf(bytes)).pages.map((item) => item.size), [[420, 540], [600, 300], [600, 400], [300, 300], [792, 612]].map((size) => size.map((value) => Math.round(value - cut))));
    near((await look(page, bytes, [[0.02, 0.02]]))[0], [0, 102, 255], "the red corner is cut off");
    // The same by dragging, for one page only.
    await open(page, "crop-pdf", mixed);
    const box = await pageBox(page);
    const handle = page.locator('[data-handle="1,1"]');
    await handle.evaluate((node) => node.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(500);
    Object.assign(box, await page.locator("[data-mark-layer]").boundingBox());
    const from = await handle.boundingBox();
    await page.mouse.move(from.x + 6, from.y + 6);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.getByRole("radio", { name: "Only page 1" }).check();
    await finish(page);
    const sizes = (await readPdf((await saveOne(page)).bytes)).pages.map((item) => item.size);
    assert.ok(Math.abs(sizes[0][0] - 210) < 12 && Math.abs(sizes[0][1] - 270) < 12, `${sizes[0]}`);
    assert.deepEqual(sizes[1], [600, 300]);
  });

  add("NEW-resize", async (page) => {
    await open(page, "resize-pdf", mixed);
    await page.getByRole("combobox", { name: "New page size" }).selectOption("a5");
    await finish(page);
    assert.deepEqual((await readPdf((await saveOne(page)).bytes)).pages.map((item) => item.size), [[420, 595], [595, 420], [595, 420], [420, 595], [595, 420]]);
    await page.getByRole("combobox", { name: "New page size" }).selectOption("custom");
    await page.getByRole("textbox", { name: "Width in mm" }).fill("5");
    await submit(page);
    await alert(page).filter({ hasText: "20 to 5000" }).waitFor();
  });

  add("NEW-fill-and-flatten", async (page) => {
    await open(page, "fill-pdf-form", file("form.pdf", await formPdf()));
    await submit(page);
    await alert(page).filter({ hasText: "required question: Full name" }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.id), "form-field-0");
    await page.getByRole("textbox", { name: /Full name/ }).fill("Sam Example");
    await page.getByRole("textbox", { name: "Notes" }).fill("مرحبا بالعالم");
    await page.getByRole("checkbox", { name: "Agree" }).check();
    await page.getByRole("radio", { name: "Post" }).check();
    await finish(page);
    const { bytes, name } = await saveOne(page);
    assert.equal(name, "form-filled.pdf");
    const values = (await PDFDocument.load(bytes)).getForm();
    assert.equal(values.getTextField("fullName").getText(), "Sam Example");
    assert.equal(values.getTextField("notes").getText(), "مرحبا بالعالم");
    assert.equal(values.getCheckBox("agree").isChecked(), true);
    assert.equal(values.getRadioGroup("contact").getSelected(), "Post");
    // The answers are visible in another reader's drawing of the page.
    await open(page, "flatten-pdf", file("filled.pdf", bytes));
    assert.match(await form(page).textContent(), /Form fields \(5\)/);
    await submit(page);
    await alert(page).filter({ hasText: "Tick this box" }).waitFor();
    await page.getByRole("checkbox", { name: /nobody can fill or edit/ }).check();
    await finish(page);
    const flat = (await saveOne(page)).bytes;
    assert.equal((await PDFDocument.load(flat)).catalog.has(PDFName.of("AcroForm")), false);
    const [{ text }] = (await readPdf(flat)).pages;
    assert.match(text, /Sam Example/);
    assert.match(text, /مرحبا/);
    await picker(page).setInputFiles(report);
    await page.getByText("no form fields or comments").waitFor();
  });

  add("NEW-form-leave-warning", async (page) => {
    await open(page, "fill-pdf-form", file("form.pdf", await formPdf()));
    await page.getByRole("textbox", { name: /Full name/ }).fill("x");
    await page.locator("main").getByRole("link", { name: "all PDF tools" }).click();
    await page.getByRole("heading", { name: "Leave without downloading?" }).waitFor();
    await button(page, "Keep editing").click();
    assert.equal(await page.getByRole("textbox", { name: /Full name/ }).inputValue(), "x");
  });

  add("NEW-form-builder", async (page) => {
    await open(page, "pdf-form-builder", report);
    await button(page, "Text box").click();
    const box = await pageBox(page);
    await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.3);
    await page.getByRole("textbox", { name: "Question" }).fill("الاسم");
    await button(page, "Tick box").click();
    await button(page, "Place it for me").click();
    await page.getByRole("textbox", { name: "Field name" }).fill("Text 1");
    await submit(page);
    await alert(page).filter({ hasText: "Two fields are named" }).waitFor();
    await page.getByRole("textbox", { name: "Field name" }).fill("agree");
    await page.getByRole("checkbox", { name: "Required" }).check();
    await finish(page);
    const fields = (await PDFDocument.load((await saveOne(page)).bytes)).getForm().getFields();
    assert.deepEqual(fields.map((field) => [field.getName(), field.constructor.name.replace(/\d+$/, ""), field.isRequired()]), [["Text 1", "PDFTextField", false], ["agree", "PDFCheckBox", true]]);
    const place = fields[0].acroField.getWidgets()[0].getRectangle();
    assert.ok(Math.abs(place.x - 84) < 6 && Math.abs(place.y + place.height / 2 - 378) < 8, JSON.stringify(place));
  });

  add("NEW-protect-and-unlock", async (page) => {
    const said = [];
    page.on("console", (message) => said.push(message.text()));
    const requests = [];
    page.on("request", (request) => requests.push(`${request.url()} ${request.postData() ?? ""}`));
    const password = "كلمة سر QZX-pass-77";
    await open(page, "protect-pdf", report);
    await page.getByRole("textbox", { name: "Password", exact: true }).fill("short");
    await submit(page);
    await alert(page).filter({ hasText: "at least 8" }).waitFor();
    await page.getByRole("textbox", { name: "Password", exact: true }).fill(password);
    await page.getByRole("textbox", { name: "Password again" }).fill(`${password}x`);
    await submit(page);
    await alert(page).filter({ hasText: "different" }).waitFor();
    await page.getByRole("textbox", { name: "Password again" }).fill(password);
    await finish(page);
    assert.equal(await page.getByRole("textbox", { name: "Password", exact: true }).inputValue(), "", "the password is cleared");
    const locked = (await saveOne(page)).bytes;
    assert.ok(locked.includes("/AESV3"));
    const attempt = (secret) => { const task = getDocument({ data: new Uint8Array(locked), password: secret, verbosity: 0 }); return task.promise.then(async (pdf) => { const { numPages } = pdf; await task.destroy(); return numPages; }, (error) => error.name); };
    assert.deepEqual([await attempt(), await attempt("wrong"), await attempt(password)], ["PasswordException", "PasswordException", 6]);
    await open(page, "unlock-pdf");
    await picker(page).setInputFiles(file("locked.pdf", locked));
    await form(page).waitFor();
    await page.getByRole("textbox", { name: "Password" }).fill("wrong");
    await submit(page);
    await alert(page).filter({ hasText: "not the password" }).waitFor();
    await page.getByRole("textbox", { name: "Password" }).fill(password);
    await finish(page);
    const open_ = await saveOne(page);
    assert.equal(open_.name, "locked-unlocked.pdf");
    assert.deepEqual((await readPdf(open_.bytes)).pages.map((item) => item.text), Array.from({ length: 6 }, (_, at) => `Body ${at + 1}`));
    await picker(page).setInputFiles(report);
    await alert(page).filter({ hasText: "has no password" }).waitFor();
    await picker(page).setInputFiles(sample("restricted"));
    await form(page).waitFor();
    await page.getByRole("textbox", { name: "Owner's password" }).fill("guess");
    await submit(page);
    await alert(page).waitFor();
    assert.equal(await result(page).count(), 0);
    const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, location.href]));
    assert.ok(![...said, ...requests, stored].some((text) => text.includes("QZX-pass") || text.includes(encodeURIComponent("كلمة"))), "the password stays in the page");
  });

  for (const [language, arabic, lines] of [["eng", false, EN], ["ara", true, AR]]) {
    add(`NEW-ocr-${language}`, async (page) => {
      const outside = [];
      page.on("request", (request) => { if (!/^(blob|data):/.test(request.url()) && new URL(request.url()).origin !== ORIGIN && !/google|vercel/.test(request.url())) outside.push(request.url()); });
      await open(page, "pdf-ocr", file("scan.pdf", await scanPdf([{ lines, arabic }, { lines, arabic, turn: 90 }])));
      await page.getByRole("combobox", { name: "Language in the picture" }).selectOption(language);
      await page.getByRole("textbox", { name: "Pages" }).fill("1");
      await submit(page);
      await result(page).waitFor({ timeout: 90000 });
      const read = await page.getByRole("textbox", { name: "Page 1" }).inputValue();
      const wrong = errors(lines.join(" "), read.replace(/\s+/g, " ").trim());
      assert.ok(wrong <= 0.05, `${wrong} of the characters are wrong: ${read}`);
      const made = await save(page, () => button(page, "Download searchable PDF").click());
      assert.equal(made.name, "scan-searchable.pdf");
      const { pages } = await readPdf(made.bytes);
      // The PDF holds what was read, in the same order, and nothing is lost on the way.
      assert.ok(errors(read.replace(/\s+/g, " ").trim(), pages[0].text) <= 0.01, `${pages[0].text} is not ${read}`);
      assert.ok(pages[0].text.includes(lines[1]), "a phrase can be found");
      assert.equal(pages[1].text, "");
      assert.deepEqual(outside, [], "nothing comes from other sites");
      // The page looks the same as before.
      const points = [[0.5, 0.05], [0.15, 0.11], [0.5, 0.9]];
      assert.deepEqual(await look(page, made.bytes, points), await look(page, await scanPdf([{ lines, arabic }, { lines, arabic, turn: 90 }]), points));
      // Pages that now have text are not read again.
      await open(page, "pdf-ocr", file("again.pdf", made.bytes));
      await page.getByRole("textbox", { name: "Pages" }).fill("1");
      await submit(page);
      await page.getByRole("heading", { name: "This PDF already has text" }).waitFor({ timeout: 60000 });
      return { wrong: Math.round(wrong * 1000) / 10 };
    }, { alone: true });
  }

  add("NEW-image-to-text", async (page) => {
    await open(page, "image-to-text");
    await picker(page).setInputFiles([file("letter.jpg", scan(EN, { height: 700 }), "image/jpeg"), file("broken.png", Buffer.from("no"), "image/png"), file("notes.pdf", report.buffer)]);
    await alert(page).filter({ hasText: "1 file left out" }).waitFor();
    await submit(page);
    await result(page).waitFor({ timeout: 90000 });
    const text = page.getByRole("textbox", { name: "Image 1" });
    assert.ok((await text.inputValue()).includes(EN[1]));
    await page.getByText("could not open or read this image").waitFor();
    await text.fill("Corrected مرحبا");
    const saved = await save(page, () => button(page, "Download text (TXT)").click());
    assert.match(saved.bytes.toString("utf8"), /Corrected مرحبا/);
    await submit(page);
    await button(page, "Cancel").click();
    assert.equal(await result(page).count(), 0);
  }, { alone: true });

  add("NEW-word-and-excel-out", async (page) => {
    await open(page, "pdf-to-word", report);
    await finish(page);
    await page.getByRole("textbox", { name: "Page 1" }).fill("# عنوان\n\nEdited & checked");
    const word = await save(page, () => button(page, "Download Word file").click());
    assert.equal(word.name, "تقرير-report.docx");
    const xml = await (await JSZip.loadAsync(word.bytes)).file("word/document.xml").async("string");
    assert.match(xml, /Heading1.*w:bidi.*عنوان/);
    assert.match(xml, /Edited &amp; checked/);
    assert.match(xml, /Body 6/);
    await open(page, "pdf-to-excel", file("prices.pdf", await tablePdf()));
    await finish(page);
    assert.equal(await page.getByRole("textbox", { name: "B2", exact: true }).inputValue(), "12");
    await page.getByRole("textbox", { name: "A4", exact: true }).fill("قفازات");
    await button(page, "Remove column B").click();
    const sheet = await save(page, () => button(page, "Download Excel file").click());
    const cells = await (await JSZip.loadAsync(sheet.bytes)).file("xl/worksheets/sheet1.xml").async("string");
    assert.match(cells, /قفازات/);
    assert.match(cells, /<c r="B3"><v>1250<\/v>/);
    assert.ok(!cells.includes("<f>"));
    assert.ok(!cells.includes("Quantity"));
    const csv = await save(page, () => button(page, "Download CSV").click());
    assert.match(csv.bytes.toString("utf8"), /^\ufeffItem,Price\r\nSeed trays,4\.50\r\nCompost,"1,250\.00"\r\nقفازات,'=1\+1\r\n$/);
    await picker(page).setInputFiles(sample("fax"));
    await form(page).waitFor();
    await submit(page);
    await alert(page).filter({ hasText: "no text in this PDF" }).waitFor();
  });

  add("NEW-word-and-excel-in", async (page) => {
    await open(page, "word-to-pdf");
    await picker(page).setInputFiles(file("old.docx", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0]), "application/msword"));
    await alert(page).filter({ hasText: "older Word format" }).waitFor();
    await picker(page).setInputFiles(file("تقرير.docx", await docx(), "application/octet-stream"));
    await form(page).waitFor();
    await finish(page);
    const word = await saveOne(page);
    assert.equal(word.name, "تقرير.pdf");
    assert.equal((await readPdf(word.bytes)).pages[0].text, `Garden report ${MARKER} opens at nine. Day Hours Monday 9 to 5 الحديقة مفتوحة`);
    await open(page, "excel-to-pdf");
    await picker(page).setInputFiles(file("prices.xlsx", await xlsx(), "application/octet-stream"));
    await form(page).waitFor();
    await finish(page);
    const { pages } = await readPdf((await saveOne(page)).bytes);
    assert.ok(pages.length > 1);
    assert.ok(pages.every((item) => item.text.startsWith("Item Price From")));
    assert.match(pages[0].text, /Thing 1 £1,000\.50 01\/01\/2024/);
    assert.deepEqual(pages.map((item) => item.text).join(" ").match(/Thing \d+/g), Array.from({ length: 80 }, (_, at) => `Thing ${at + 1}`));
  });

  add("NEW-html-hostile", async (page) => {
    const outside = [];
    page.on("request", (request) => { if (/evil/.test(request.url())) outside.push(request.url()); });
    const talk = [];
    page.on("dialog", (dialog) => { talk.push(dialog.message()); void dialog.dismiss(); });
    await open(page, "html-to-pdf");
    await page.getByRole("textbox", { name: "HTML" }).fill(`<h1>مرحبا Notes</h1><script>top.hacked=1;alert(1)</script><img src=x onerror="top.hacked=1"><img src="https://evil.example/a.png"><style>@import url(https://evil.example/b.css);h1{background:url(https://evil.example/c.png);color:rgb(1,2,3)}@font-face{font-family:x;src:url(https://evil.example/f.woff)}h1{font-family:x}</style>
      <svg><style>@import "https://evil.example/d.css"</style><a href="javascript:top.hacked=1"><text>t</text></a></svg><iframe srcdoc="<script>top.hacked=1</script>"></iframe><math><mtext><table><mglyph><style><img src onerror="top.hacked=1"></style></mglyph></table></mtext></math><a id="go" href="https://evil.example/go">link</a><form action="https://evil.example"><button>send</button></form><meta http-equiv="refresh" content="0;url=https://evil.example/r">`);
    const frame = page.frameLocator('iframe[title="Preview of your HTML"]');
    await frame.getByRole("heading", { name: "مرحبا Notes" }).waitFor();
    assert.equal(await frame.locator("h1").evaluate((node) => getComputedStyle(node).color), "rgb(1, 2, 3)");
    await frame.locator("#go").click({ noWaitAfter: true });
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => window.hacked), undefined);
    assert.deepEqual([outside, talk], [[], []]);
    assert.equal(await frame.locator("script, iframe, form, object").count(), 0);
    // The print window cannot be read by a test, so this checks that it is asked for.
    const printed = await page.evaluate(() => { const view = document.querySelector("iframe").contentWindow; view.print = () => { window.printed = view.document.body.innerText; }; return true; });
    assert.ok(printed);
    await button(page, "Print or save as PDF").click();
    assert.match(await page.evaluate(() => window.printed), /مرحبا Notes/);
  });

  add("NEW-greyscale", async (page) => {
    await open(page, "grayscale-pdf");
    const pdf = await PDFDocument.create();
    const font = await pdf.embedFont("Helvetica");
    const first = pdf.addPage([595, 842]);
    first.drawImage(await pdf.embedJpg(await photo(page, { width: 900, height: 700 })), { x: 0, y: 400, width: 595, height: 442 });
    first.drawImage(await pdf.embedPng(await photo(page, { width: 300, height: 200, type: "image/png", clear: true })), { x: 0, y: 100, width: 300, height: 200 });
    first.drawText("Red words", { x: 40, y: 40, size: 20, font, color: rgb(1, 0, 0) });
    await picker(page).setInputFiles(file("photo.pdf", Buffer.from(await pdf.save())));
    await form(page).waitFor();
    await finish(page);
    assert.match(await result(page).textContent(), /found no colour left/);
    const { bytes } = await saveOne(page);
    assert.equal((await readPdf(bytes)).pages[0].text, "Red words");
    for (const color of await look(page, bytes, [[0.1, 0.1], [0.9, 0.4], [0.1, 0.7], [0.08, 0.945]])) assert.ok(Math.max(...color) - Math.min(...color) <= 3, `${color}`);
  });

  add("NEW-compare", async (page) => {
    const make = async (words, extra) => { const pdf = await PDFDocument.create(); const font = await pdf.embedFont("Helvetica"); pdf.addPage([420, 540]).drawText("The same page", { x: 40, y: 400, size: 14, font }); pdf.addPage([420, 540]).drawText(words, { x: 40, y: 400, size: 14, font }); if (extra) pdf.addPage([420, 540]).drawText("New page", { x: 40, y: 400, size: 14, font }); return Buffer.from(await pdf.save()); };
    await open(page, "compare-pdf");
    await page.locator('[data-side="first"]').setInputFiles(file("v1.pdf", await make("The fee is 50 pounds")));
    await page.getByRole("region", { name: "First PDF" }).getByText("v1.pdf").waitFor();
    await page.locator('[data-side="second"]').setInputFiles(file("v2.pdf", await make("The fee is 65 pounds", true)));
    await page.getByRole("region", { name: "Second PDF" }).getByText("v2.pdf").waitFor();
    await button(page, "Compare").click();
    await page.getByRole("heading", { name: "2 pages with differences" }).waitFor({ timeout: 30000 });
    const changed = page.getByRole("region", { name: "Changed words" });
    assert.equal(await changed.locator("del").textContent(), "removed: 50");
    assert.equal(await changed.locator("ins").textContent(), "added: 65");
    await page.getByRole("img", { name: "Page 2 of the second PDF" }).waitFor();
    await button(page, "Next").click();
    await page.getByText("Page 3 is only in the second PDF.").waitFor();
    const list = (await save(page, () => button(page, "Download the list").click())).bytes.toString("utf8");
    assert.match(list, /Pages with differences: 2, 3/);
    await page.locator('[data-side="second"]').setInputFiles(file("v1 copy.pdf", await make("The fee is 50 pounds")));
    await page.getByText("v1 copy.pdf").waitFor();
    await button(page, "Compare").click();
    await page.getByRole("heading", { name: "We found no differences" }).waitFor({ timeout: 30000 });
  });

  add("NEW-extract-images", async (page) => {
    await open(page, "extract-pdf-images");
    const jpeg = await photo(page, { width: 640, height: 480 });
    const png = await photo(page, { width: 200, height: 100, type: "image/png", clear: true });
    const pdf = await PDFDocument.create();
    const [one, two] = [await pdf.embedJpg(jpeg), await pdf.embedPng(png)];
    pdf.addPage([400, 400]).drawImage(one, { x: 0, y: 0, width: 100, height: 75 });
    const second = pdf.addPage([400, 400]);
    second.drawImage(one, { x: 0, y: 0, width: 100, height: 75 });
    second.drawImage(two, { x: 0, y: 100, width: 100, height: 50 });
    await picker(page).setInputFiles(file("photos.pdf", Buffer.from(await pdf.save())));
    await form(page).waitFor();
    await finish(page);
    await page.getByRole("heading", { name: "We found 2 images" }).waitFor();
    const zip = await save(page, () => button(page, "Download all as ZIP").click());
    const files = Object.values((await JSZip.loadAsync(zip.bytes)).files);
    assert.deepEqual(files.map((item) => item.name), ["photos-image-1.jpg", "photos-image-2.png"]);
    assert.ok((await files[0].async("nodebuffer")).equals(jpeg), "the JPG is copied exactly");
    const colors = await page.evaluate(async (data) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height }); const context = canvas.getContext("2d"); context.drawImage(image, 0, 0); return [[image.width, image.height], [...context.getImageData(20, 50, 1, 1).data], context.getImageData(180, 50, 1, 1).data[3]]; }, (await files[1].async("nodebuffer")).toString("base64"));
    assert.deepEqual(colors[0], [200, 100]);
    assert.equal(colors[1][3], 255);
    assert.equal(colors[2], 0, "see-through parts stay see-through");
  });

  add("NEW-blank-pages", async (page) => {
    await open(page, "remove-blank-pages", file("scan.pdf", await blankish()));
    await page.getByText("2 pages may be blank: 2, 4").waitFor();
    assert.equal(await page.getByRole("button", { name: /^Remove \d/ }).count(), 0, "nothing is chosen at first");
    await page.getByRole("combobox", { name: "What counts as blank" }).selectOption("strict");
    await page.getByText("1 page may be blank: 2").waitFor();
    await page.getByRole("checkbox", { name: "Remove Page 2" }).check();
    await button(page, "Remove 1 page").click();
    await result(page).waitFor();
    assert.equal((await readPdf((await saveOne(page)).bytes)).pages.length, 4);
    await open(page, "blank-pdf");
    await page.getByRole("textbox", { name: "Number of pages" }).fill("0");
    await submit(page);
    await alert(page).filter({ hasText: "1 to 300" }).waitFor();
    await page.getByRole("textbox", { name: "Number of pages" }).fill("3");
    await page.getByRole("radio", { name: "Squares" }).check();
    await finish(page);
    assert.deepEqual((await readPdf((await saveOne(page)).bytes)).pages.map((item) => item.size), [[595, 842], [595, 842], [595, 842]]);
  });

  add("NEW-attachments", async (page) => {
    await open(page, "pdf-attachments", file("rich.pdf", await richPdf(MARKER)));
    await page.getByText("2 attached files in this PDF").waitFor();
    await page.getByText("This type of file can run programs.").waitFor();
    const data = await save(page, () => button(page, "Download data.csv").click());
    assert.deepEqual([data.name, data.bytes.toString()], ["data.csv", MARKER]);
    await button(page, "Remove data.csv").click();
    await page.locator("[data-attachment-input]").setInputFiles(file("ملاحظة.txt", Buffer.from("hello"), "text/plain"));
    await finish(page);
    const { bytes } = await saveOne(page);
    await picker(page).first().setInputFiles(file("changed.pdf", bytes));
    await page.getByText("2 attached files in this PDF").waitFor();
    const main = await form(page).textContent();
    assert.ok(main.includes("ملاحظة.txt") && main.includes("setup.exe") && !main.includes("data.csv"));
  });

  add("NEW-reader", async (page) => {
    await open(page, "pdf-reader");
    await picker(page).setInputFiles(file("دليل.pdf", await richPdf(MARKER)));
    const reader = page.getByRole("group", { name: "PDF reader" });
    await reader.waitFor();
    await button(page, "Search").click();
    await page.getByRole("searchbox", { name: "Words to find" }).fill("WARRANTY");
    await button(page, "Find").click();
    await page.getByText("1 result", { exact: true }).waitFor();
    assert.equal(await page.getByRole("textbox", { name: /^Page/ }).inputValue(), "3");
    await page.locator(".pdf-reader-text .found-now").waitFor();
    const [text, sheet] = [await page.locator(".pdf-reader-text .found-now").boundingBox(), await page.getByRole("img", { name: "Page 3 of 4" }).boundingBox()];
    assert.ok(Math.abs((text.x - sheet.x) / sheet.width - 40 / 420) < 0.02 && Math.abs((text.y + text.height - sheet.y) / sheet.height - 140 / 540) < 0.03, "text lies over the words");
    await button(page, "Contents").click();
    await page.getByRole("button", { name: /Start/ }).click();
    await page.getByRole("img", { name: "Page 1 of 4" }).waitFor();
    await page.getByRole("button", { name: /الضمان/ }).click();
    await page.getByRole("img", { name: "Page 3 of 4" }).waitFor();
    await page.getByRole("region", { name: "Scrollable PDF page" }).focus();
    await page.keyboard.press("PageDown");
    await page.getByRole("img", { name: "Page 4 of 4" }).waitFor();
    await page.keyboard.press("Home");
    await page.getByRole("img", { name: "Page 1 of 4" }).waitFor();
    const copy = await save(page, () => reader.locator("..").getByRole("button", { name: "Download" }).first().click());
    assert.equal(copy.name, "دليل.pdf");
  });

  add("NEW-webp-contact-and-logo", async (page) => {
    await open(page, "pdf-to-images", mixed);
    const webp = page.getByRole("radio", { name: /^WebP/ });
    const canWrite = await page.evaluate(() => new Promise((done) => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = 1; canvas.toBlob((blob) => done(blob?.type === "image/webp"), "image/webp"); }));
    assert.equal(await webp.count(), canWrite ? 1 : 0, "offered only where it can be saved");
    if (canWrite) {
      await webp.check();
      await page.getByRole("button", { name: "Convert to WebP" }).click();
      const image = await save(page, () => page.getByRole("button", { name: /^Download page 1/ }).click());
      assert.equal(image.name, "mixed-page-1.webp");
      assert.deepEqual([image.bytes.subarray(0, 4).toString(), image.bytes.subarray(8, 12).toString()], ["RIFF", "WEBP"]);
    }
    await open(page, "pdf-n-up", report);
    await page.getByRole("radio", { name: /^Contact sheet/ }).check();
    await page.getByRole("textbox", { name: "Pages" }).fill("2, 5-6");
    await finish(page);
    const contact = await saveOne(page);
    assert.equal(contact.name, "تقرير-report-contact-sheet.pdf");
    assert.match((await readPdf(contact.bytes)).pages[0].text, /Body 2 2 Body 5 5 Body 6 6/);
    await open(page, "watermark-pdf", mixed);
    await page.getByRole("radio", { name: /^A picture/ }).check();
    await submit(page);
    await alert(page).filter({ hasText: "Choose an image" }).waitFor();
    const logo = createCanvas(100, 100);
    const context = logo.getContext("2d");
    context.fillStyle = "#00ff00";
    context.fillRect(0, 0, 50, 100);
    await page.locator("[data-watermark-input]").setInputFiles(file("logo.png", logo.toBuffer("image/png"), "image/png"));
    await page.getByText("logo.png").waitFor();
    await page.getByRole("combobox", { name: "Strength" }).selectOption("1");
    await finish(page);
    const colors = await look(page, (await saveOne(page)).bytes, [[0.4, 0.5], [0.6, 0.5]]);
    near(colors[0], [0, 255, 0], "the picture is there");
    near(colors[1], [0, 102, 255], "see-through parts show the page");
  });

  add("NEW-copy-button", async (page) => {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, "pdf-to-text", report);
    await finish(page);
    await button(page, "Copy").click();
    await button(page, "Copied").waitFor();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Body 1/);
  }, { engines: ["chromium"] });

  add("NEW-redaction-held-back", async (page) => {
    if (process.env.QA_REDACT) return;
    assert.equal((await page.request.get(`${ORIGIN}/tools/redact-pdf`)).status(), 404);
    assert.ok(!(await (await page.request.get(`${ORIGIN}/sitemap.xml`)).text()).includes("redact-pdf"));
  });

  // Only with a server that has the page open: a development server, or a build with PDF_REDACTION_REVIEW=1.
  if (process.env.QA_REDACT) for (const method of ["text", "picture"]) {
    add(`NEW-redaction-${method}`, async (page) => {
      const pdf = await PDFDocument.create();
      const font = await pdf.embedFont("Helvetica");
      const first = pdf.addPage([400, 800]);
      first.drawText(MARKER, { x: 50, y: 700, size: 14, font });
      first.drawText("Public line stays", { x: 50, y: 650, size: 14, font });
      pdf.setTitle(MARKER);
      await open(page, "redact-pdf", file("private.pdf", Buffer.from(await pdf.save())));
      await drag(page, await pageBox(page), [0.1, 0.1], [0.7, 0.14]);
      if (method === "picture") await page.getByRole("radio", { name: /^Turn the pages into pictures/ }).check();
      await submit(page);
      await alert(page).filter({ hasText: "tick this box" }).waitFor();
      await page.getByRole("checkbox", { name: /I checked every marked area/ }).check();
      await finish(page);
      const { bytes } = await saveOne(page);
      assert.ok(!bytes.includes(MARKER));
      const { pages, info } = await readPdf(bytes);
      assert.equal(pages[0].text.trim(), method === "text" ? "Public line stays" : "");
      assert.equal(info.Title, undefined);
      near((await look(page, bytes, [[0.3, 0.12]]))[0], [0, 0, 0], "the area is black");
    });
  }

  // -------------------------------------------------- the same checks for every tool

  const nothing = async () => {};
  const tick = (name) => async (page) => page.getByRole("checkbox", { name }).check();
  const choose = async (page, chosen) => { await picker(page).first().setInputFiles(chosen); await form(page).waitFor({ timeout: 30000 }); };
  const named = (bytes, ending = "pdf", type) => file(`${MARKER}.${ending}`, bytes, type);
  const EVERY = {
    "crop-pdf": { files: () => report.buffer, setUp: (page) => page.getByRole("spinbutton", { name: "Top" }).fill("20") },
    "resize-pdf": { files: () => report.buffer },
    "fill-pdf-form": { files: formPdf, setUp: (page) => page.getByRole("textbox", { name: /Full name/ }).fill(MARKER) },
    "flatten-pdf": { files: formPdf, setUp: tick(/nobody can fill or edit/) },
    "pdf-form-builder": { files: () => report.buffer, setUp: async (page) => { await button(page, "Text box").click(); await button(page, "Place it for me").click(); } },
    "protect-pdf": { files: () => report.buffer, setUp: async (page) => { await page.getByRole("textbox", { name: "Password", exact: true }).fill(MARKER); await page.getByRole("textbox", { name: "Password again" }).fill(MARKER); } },
    "pdf-to-word": { files: () => report.buffer },
    "pdf-to-excel": { files: tablePdf },
    "grayscale-pdf": { files: () => report.buffer },
    "extract-pdf-images": { files: () => scanPdf([{ lines: EN }]) },
    "remove-blank-pages": { files: blankish, setUp: tick("Remove Page 2") },
    "pdf-attachments": { files: () => richPdf(MARKER), setUp: (page) => button(page, "Remove data.csv").click() },
    "word-to-pdf": { files: docx, ending: "docx" },
    "excel-to-pdf": { files: xlsx, ending: "xlsx" },
    "blank-pdf": {},
  };
  for (const [id, { files, setUp = nothing, ending }] of Object.entries(EVERY)) {
    const begin = async (page) => { await open(page, id); if (files) await choose(page, named(await files(), ending)); };
    add(`EVERY-private-offline-${id}`, async (page) => {
      const requests = [];
      const said = [];
      page.on("request", (request) => requests.push([request.method(), request.url(), request.postData() ?? ""]));
      page.on("console", (message) => said.push(message.text()));
      await begin(page);
      await setUp(page);
      if (["word-to-pdf", "excel-to-pdf"].includes(id)) await page.waitForLoadState("networkidle");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      await page.context().setOffline(true);
      const before = requests.length;
      await finish(page);
      const outside = requests.slice(before).filter(([, url]) => !/^(blob|data):/.test(url) && !/\.(js|mjs)(\?|$)|[?&]_rsc=|\/pdf-engines\//.test(url));
      // Engine files are kept by the browser, so asking for them again needs no connection.
      assert.deepEqual(outside, [], "no connection is needed");
      for (const [method, url, body] of requests) {
        if (/^(blob|data):/.test(url)) continue;
        assert.ok(!`${url}${body}`.toLowerCase().includes(MARKER.toLowerCase()), url);
        if (new URL(url).origin === ORIGIN) assert.equal(method, "GET", url);
      }
      const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.title, location.href]));
      assert.ok(![stored, ...said].some((text) => text.toLowerCase().includes(MARKER.toLowerCase())), "not stored or logged");
    });
    for (const [theme, viewport] of [["light", DESKTOP], ["dark", { width: 320, height: 700 }]]) {
      add(`EVERY-accessible-${theme}-${id}`, async (page, shot) => {
        await open(page, id);
        const issues = (await axe(page)).map((issue) => `start ${issue}`);
        if (files) await choose(page, named(await files(), ending));
        await setUp(page);
        issues.push(...(await axe(page)).map((issue) => `ready ${issue}`));
        assert.ok(await overflow(page) <= 0, "scrolls sideways before");
        await shot("ready");
        await finish(page);
        issues.push(...(await axe(page)).map((issue) => `done ${issue}`));
        assert.deepEqual(issues, []);
        assert.ok(await overflow(page) <= 0, "scrolls sideways");
        assert.match(await page.evaluate(() => document.activeElement?.id ?? ""), /result$/, "focus is on the result");
        await shot("done");
      }, { theme, viewport, touch: theme === "dark" });
    }
  }
  // Tools whose steps do not follow the usual form.
  const OTHER = {
    "unlock-pdf": async (page) => { await picker(page).setInputFiles(sample("restricted")); await form(page).waitFor(); },
    "pdf-reader": async (page) => { await picker(page).setInputFiles(file("rich.pdf", await richPdf(MARKER))); await button(page, "Search").click(); await page.getByRole("searchbox", { name: "Words to find" }).fill("warranty"); await button(page, "Find").click(); await page.locator(".found-now").waitFor(); },
    "compare-pdf": async (page) => { for (const side of ["first", "second"]) { await page.locator(`[data-side="${side}"]`).setInputFiles(side === "first" ? report : file("table.pdf", await tablePdf())); await page.getByText(side === "first" ? report.name : "table.pdf").waitFor(); } await button(page, "Compare").click(); await page.getByRole("heading", { name: /with differences/ }).waitFor({ timeout: 40000 }); await page.getByRole("img", { name: /of the second PDF/ }).first().waitFor(); },
    "html-to-pdf": async (page) => { await button(page, "Try an example").click(); await page.getByRole("heading", { name: "Preview" }).waitFor(); },
    "image-to-text": async (page) => { await picker(page).setInputFiles(file("a.jpg", scan(EN, { height: 700 }), "image/jpeg")); await form(page).waitFor(); },
    "pdf-ocr": async (page) => { await choose(page, report); await submit(page); await result(page).waitFor({ timeout: 60000 }); },
    "watermark-pdf": async (page) => { await choose(page, report); await page.getByRole("radio", { name: /^A picture/ }).check(); },
  };
  for (const [id, setUp] of Object.entries(OTHER)) {
    for (const [theme, viewport] of [["light", DESKTOP], ["dark", { width: 320, height: 700 }]]) {
      add(`OTHER-accessible-${theme}-${id}`, async (page, shot) => {
        await open(page, id);
        const issues = (await axe(page)).map((issue) => `start ${issue}`);
        await setUp(page);
        issues.push(...(await axe(page)).map((issue) => `ready ${issue}`));
        await shot("ready");
        assert.deepEqual(issues, []);
        assert.ok(await overflow(page) <= 0, "scrolls sideways");
      }, { theme, viewport, touch: theme === "dark" });
    }
  }
}
