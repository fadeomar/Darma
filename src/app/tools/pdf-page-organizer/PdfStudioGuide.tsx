import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import type { PdfTaskId } from "./pdfTasks";
import { StartTaskButton } from "./StartTaskButton";

const HELP = "Pick the task on the first screen, or in the list above your pages. Then select one page.";
const PLACE = "Press Choose position, then click or tap the page where it should go. You can also let the tool place it for you.";
const DONE = "Choose Done, then Download all pages.";

const GUIDES: { title: string; items: { title: string; steps: string[]; note?: string }[] }[] = [
  {
    title: "Combine and arrange pages",
    items: [
      { title: "How to merge PDF files", steps: ["Choose Merge PDFs and pick two or more files. You can also add them one at a time.", "To bring in another file, choose Add PDFs, or drop it anywhere on the page.", "Check the order. Files join in the order you add them.", "Choose Download all pages."] },
      { title: "How to reorder PDF pages", steps: ["With a mouse, drag a page by the handle in its corner.", "Or select one page and choose Earlier or Later. This also works on phones and with a keyboard.", "To move several pages together, select them and choose Move selected."] },
      { title: "How to rotate PDF pages", steps: ["Select the pages that are the wrong way round.", "Choose Rotate left or Rotate right. Each press turns them a quarter turn.", "Choose Download all pages."] },
      { title: "How to delete pages from a PDF", steps: ["Select the pages you do not want.", "Choose Remove. If you change your mind, choose Undo.", "Choose Download all pages."], note: "The file you started with does not change. The download is a new PDF." },
      { title: "How to duplicate PDF pages", steps: ["Select the pages you want to repeat.", "Choose Duplicate. Each copy appears after its original.", "Choose Download all pages."] },
    ],
  },
  {
    title: "Add text and highlights",
    items: [
      { title: "How to add text to a PDF", steps: [HELP.replace("the task", "Add text"), "Choose Add text to page. The number of your page is on the button.", "Click or tap the page where the text should start, then type.", "Set the size, alignment and text colour, then choose Apply text.", DONE], note: "This adds new text on top of the page. It cannot change text already in the PDF." },
      { title: "How to add Arabic text to a PDF", steps: ["Start as you would for any other text, and type or paste Arabic in the Text box.", "Letters join and run from right to left for you. You can mix Arabic, English and numbers in one block.", "Choose Align right if you want the lines to line up on the right, then choose Apply text."], note: "The page looks as it did in the editor. Some PDF readers copy or search Arabic with spaces or punctuation in the wrong place." },
      { title: "How to add an image to a PDF", steps: [HELP.replace("the task", "Add an image"), "Choose Add an image to page. The number of your page is on the button.", "Choose Choose an image and pick a JPG or PNG.", "Drag it into place and drag a corner to change its size.", DONE], note: "Details stored in a photo, such as where it was taken, are not copied into the PDF." },
      { title: "How to draw on a PDF", steps: [HELP.replace("the task", "Draw on a page"), "Choose Draw on page. The number of your page is on the button.", "Use the pen, or choose a line, arrow, rectangle or circle.", "To move or remove a drawing, choose Select and then the drawing.", DONE], note: "A drawing does not hide information safely. What is under it stays in the file." },
      { title: "How to highlight a PDF", steps: [HELP.replace("the task", "Highlight areas"), "Choose Highlight page. The number of your page is on the button.", "Drag across the area you want to mark.", "Change the highlight colour or opacity if you need to.", DONE], note: "A highlight covers a rectangle. It does not select the words underneath." },
      { title: "How to move and resize what you added", steps: ["In the page editor, choose Select, then click or tap the item.", "Drag it to move it, or drag a handle to resize it. The arrow keys move it too.", "For small steps, open Position and size and use the buttons there.", "Undo and Redo work while the editor is open."] },
    ],
  },
  {
    title: "Sign a PDF",
    items: [
      { title: "How to draw a signature", steps: [HELP.replace("the task", "Sign a PDF"), "Choose Sign page, then Draw. The number of your page is on the button.", "Draw with a mouse, finger or stylus. Clear lets you start again.", PLACE, DONE] },
      { title: "How to type a signature", steps: ["Open the signature tool as above, then choose Type.", "Enter your name in Name to sign. It appears in a handwriting style.", PLACE, DONE] },
      { title: "How to upload a signature image", steps: ["Open the signature tool as above, then choose Upload.", "Choose image and pick a PNG or JPEG of your signature, up to 5 MB.", PLACE, "Drag it into position and resize it if you need to.", DONE], note: "A PNG with a transparent background will not hide the page behind it." },
    ],
  },
  {
    title: "Save your work",
    items: [
      { title: "How to download the complete PDF", steps: ["Check the page order. Choose Preview on any page to see it larger and zoom in.", "Choose Download all pages at the bottom of the workspace.", "Your browser saves a new file called organized.pdf."] },
      { title: "How to extract selected pages", steps: ["Select the pages you want. Or type a range such as 1, 3-5 in Page range and choose Select range.", "Choose Export selected. The button shows how many pages will be saved.", "Your browser saves a new file called selected-pages.pdf."], note: "Export selected saves only the pages you marked. Download all pages saves everything." },
    ],
  },
];

const USES: { title: string; text: string; task: PdfTaskId; action: string }[] = [
  { title: "Sign contracts without printing", text: "Put your visible signature on a contract, approval or application form and download the updated PDF.", task: "sign", action: "Sign a PDF" },
  { title: "Combine invoices and receipts", text: "Put invoices, receipts and payment confirmations into one file before you send them.", task: "merge", action: "Merge PDFs" },
  { title: "Review documents and study notes", text: "Mark the parts that matter before you share a report or revise a chapter.", task: "highlight", action: "Highlight areas" },
  { title: "Prepare an application", text: "Put pages in order, turn sideways scans and take out anything you do not need.", task: "reorder", action: "Reorder pages" },
  { title: "Add names, dates and notes", text: "Write new information on a form or letter, in English, Arabic or both.", task: "text", action: "Add text" },
  { title: "Share only the relevant pages", text: "Save a few pages from a long document as a separate PDF.", task: "extract", action: "Extract pages" },
];

const LIMITS: [string, string][] = [
  ["Size", "Up to 50 MB and 300 pages open at once, across all files."],
  ["Locked files", "Encrypted and password-protected PDFs cannot be opened. This includes files that only restrict printing or editing."],
  ["Existing text", "You can add text, but you cannot edit the text already in a PDF."],
  ["Highlights", "They cover an area. They do not select the words underneath."],
  ["Signatures you add", "They are pictures on the page, not certificate-based digital signatures."],
  ["Existing digital signatures and features", "The download is a new document. Original digital signatures, bookmarks and interactive forms may be lost."],
  ["Unusual characters", "Added Latin and Arabic text is saved as real text. If a block contains a character our fonts do not have, such as an emoji, that block is saved as a picture."],
  ["Arabic copy and search", "Arabic looks as it does in the editor, but some PDF readers copy or search it with spaces or punctuation in the wrong place, mostly next to numbers or English."],
  ["Undo and redo", "Undo covers page changes. Redo is only available for text, highlights and signatures while the page editor is open."],
];

const FAQS: [string, string][] = [
  ["Is PDF Studio free?", "Yes. Every feature on this page is free to use."],
  ["Do I need to create an account?", "No. You do not need an account, an email address or an installation."],
  ["Are my PDF files uploaded to a server?", "No. Your browser opens and saves the files on your device. Their contents are not sent to us."],
  ["Can I combine multiple PDF files?", "Yes. Choose several files together or add more later, up to 50 MB and 300 pages in total."],
  ["Can I sign a PDF without printing it?", "Yes. Draw, type or upload a signature and place it on the page. It is a visible signature, not a certificate-based one. Check with the person asking if they need a particular kind."],
  ["Can I use an image of my signature?", "Yes. Upload a PNG or JPEG of up to 5 MB, then move and resize it on the page."],
  ["Can I add Arabic text?", "Yes. You can type Arabic, English or both together, and the text is saved as real text rather than a picture."],
  ["Can I edit text that is already in my PDF?", "No. You can add new text, highlights and signatures on top of a page, but the original text stays as it is."],
  ["Can I extract specific pages?", "Yes. Select the pages or type a page range, then choose Export selected."],
  ["Can I use PDF Studio on my phone?", "Yes, in your phone's browser. Use Earlier, Later or Move selected to change the page order, as the drag handle needs a mouse. Large files may be slow on older phones."],
  ["What happens if I leave before downloading?", "Your changes are lost, because nothing is saved for you. We warn you first when we can, but some browsers, mainly on phones, may not show a warning."],
  ["Can I open a password-protected PDF?", "No. You would need a copy without the password first."],
  ["Is this the same as PDF Page Organizer?", "Yes. PDF Page Organizer is the earlier name of this tool."],
];

const SECTIONS = [
  ["how-to-use", "How to use PDF Studio"],
  ["ways-to-sign", "Three ways to sign"],
  ["everyday-uses", "Everyday uses"],
  ["privacy-and-limits", "Privacy and limits"],
  ["questions", "Questions"],
] as const;

const panel = "rounded-xl border border-[var(--color-border-default)] bg-[var(--color-surface-overlay)]";
const strong = "text-[var(--color-text-primary)]";

function Section({ id, title, lead, children }: { id: (typeof SECTIONS)[number][0]; title: string; lead?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="max-w-3xl">
        <h2 id={id} className={`scroll-mt-28 text-2xl font-black tracking-[-0.02em] ${strong}`}>{title}</h2>
        {lead && <p className="mt-1.5">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className={`group ${panel}`}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-4 py-2.5 hover:bg-[var(--color-control-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] [&::-webkit-details-marker]:hidden">
        <h4 className={`text-base font-semibold ${strong}`}>{title}</h4>
        <ChevronDown aria-hidden className="size-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="grid gap-3 px-4 pb-4 pt-1">{children}</div>
    </details>
  );
}

/** A small sheet with a signature line. The three drawings differ only in how the signature got there. */
function SignatureSketch({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 240 96" aria-hidden="true" className="h-24 w-full rounded-lg bg-[var(--color-surface-subtle)]">
      <rect x="36" y="12" width="168" height="100" rx="6" fill="var(--color-surface-base)" stroke="var(--color-border-strong)" />
      <path d="M52 28h88M52 38h64" stroke="var(--color-border-strong)" strokeWidth="4" strokeLinecap="round" />
      <path d="M60 80h120" stroke="var(--color-text-secondary)" strokeDasharray="3 3" />
      {children}
    </svg>
  );
}

const scribble = <path d="M74 74c8-22 16-26 15-14s-9 20-3 12 9-14 12-7 4 9 9-2 7-12 8-3 6 8 11-1 9-9 12-1 10 5 22-4" fill="none" stroke="var(--color-accent-text)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />;

const SIGNING: { title: string; text: string; sketch: ReactNode }[] = [
  { title: "Draw it", text: "Use a mouse, a stylus or your finger. Good when you want it to look like your usual signature.", sketch: scribble },
  { title: "Type it", text: "Enter your name and it appears in a handwriting style. The easiest option with a keyboard.", sketch: <><text x="68" y="73" fontSize="17" fontStyle="italic" fontFamily="'Segoe Script','Snell Roundhand','Brush Script MT',cursive" fill="var(--color-accent-text)">Your name</text></> },
  { title: "Upload it", text: "Use a PNG or JPEG of a signature you already have, then move and resize it on the page.", sketch: <>{scribble}<rect x="66" y="50" width="104" height="30" fill="none" stroke="var(--color-primary)" strokeWidth="1.5" />{[[66, 50], [170, 50], [66, 80], [170, 80]].map(([x, y]) => <rect key={`${x}-${y}`} x={x - 3} y={y - 3} width="6" height="6" fill="var(--color-primary)" />)}</> },
];

/** Help below the tool. Rendered on the server, so all of it is in the page without JavaScript. */
export function PdfStudioGuide() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-12 pt-4 text-base leading-7 text-[var(--color-text-secondary)]">
      <nav aria-label="Help sections">
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {SECTIONS.map(([id, label]) => (
            <li key={id}><a href={`#${id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]">{label}</a></li>
          ))}
        </ul>
      </nav>

      <Section id="how-to-use" title="How to use PDF Studio">
        <ol className="grid gap-3 md:grid-cols-3">
          {[
            ["Choose your PDF files", "Pick a task or drop your files in. Several files open side by side in one workspace."],
            ["Organise or edit the pages", "Select pages to move, turn, copy or remove them. Open a page to add text, highlights or a signature."],
            ["Download your updated PDF", "Save the whole document, or only the pages you selected. The files you started with do not change."],
          ].map(([title, text], index) => (
            <li key={title} className={`flex gap-3 p-4 ${panel}`}>
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--color-primary)] text-sm font-bold text-[var(--color-primary-text)]">{index + 1}</span>
              <div><h3 className={`font-bold ${strong}`}>{title}</h3><p className="mt-1 text-sm leading-6">{text}</p></div>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-x-6 gap-y-6 lg:grid-cols-2">
          {GUIDES.map((group) => (
            <div key={group.title} className="grid gap-2">
              <h3 className={`text-lg font-bold ${strong}`}>{group.title}</h3>
              {group.items.map((item) => (
                <Fold key={item.title} title={item.title}>
                  <ol className="grid list-decimal gap-1.5 pl-5 text-sm leading-6">{item.steps.map((step) => <li key={step}>{step}</li>)}</ol>
                  {item.note && <p className="border-l-2 border-[var(--color-primary-border)] pl-3 text-sm leading-6">{item.note}</p>}
                </Fold>
              ))}
            </div>
          ))}
        </div>
      </Section>

      <Section id="ways-to-sign" title="Three ways to sign a PDF" lead="Useful for employment contracts, freelance agreements, invoices, approvals and application forms.">
        <ul className="grid gap-3 md:grid-cols-3">
          {SIGNING.map(({ title, text, sketch }) => (
            <li key={title} className={`p-4 ${panel}`}>
              <SignatureSketch>{sketch}</SignatureSketch>
              <h3 className={`mt-3 font-bold ${strong}`}>{title}</h3>
              <p className="mt-1 text-sm leading-6">{text}</p>
            </li>
          ))}
        </ul>
        <p className="max-w-3xl text-sm leading-6"><strong className={strong}>This is a visible signature, not a certificate-based digital signature.</strong> It is a picture on the page. It does not prove who signed or show whether the document changed later. If you are not sure what is accepted, ask the person who sent you the document.</p>
        <StartTaskButton task="sign">Sign a PDF now</StartTaskButton>
      </Section>

      <Section id="everyday-uses" title="How PDF Studio helps in everyday life">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {USES.map((use) => (
            <li key={use.title} className={`flex flex-col p-4 ${panel}`}>
              <h3 className={`font-bold ${strong}`}>{use.title}</h3>
              <p className="mb-2 mt-1 text-sm leading-6">{use.text}</p>
              <StartTaskButton task={use.task}>{use.action}</StartTaskButton>
            </li>
          ))}
        </ul>
      </Section>

      <p className="max-w-3xl leading-7">Need to split, compress, convert or number a PDF? See <Link href="/tools/pdf-center" className={`font-semibold underline underline-offset-4 ${strong}`}>all PDF tools</Link>.</p>

      <Section id="privacy-and-limits" title="Privacy and limits">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className={`grid content-start gap-3 p-4 text-sm leading-6 ${panel}`}>
            <h3 className={`text-lg font-bold ${strong}`}>Your files stay with you</h3>
            <p>Your browser does the work on your device. Your documents and signatures are not uploaded.</p>
            <p><strong className={strong}>Nothing is saved for you.</strong> Files, changes and signatures stay in this tab only and are gone when you close or reload it. Download when you want to keep your work.</p>
            <p>If you have changes you have not downloaded, we warn you before you leave. Some browsers, mainly on phones and tablets, may not show a warning when you close the tab or switch apps.</p>
          </div>
          <dl className="grid content-start gap-x-6 gap-y-4 text-sm leading-6 sm:grid-cols-2">
            {LIMITS.map(([term, text]) => <div key={term}><dt className={`font-bold ${strong}`}>{term}</dt><dd>{text}</dd></div>)}
          </dl>
        </div>
      </Section>

      <Section id="questions" title="Frequently asked questions">
        <dl className="grid gap-x-8 gap-y-5 md:grid-cols-2">
          {FAQS.map(([question, answer]) => <div key={question}><dt className={`font-bold ${strong}`}>{question}</dt><dd className="mt-0.5 text-sm leading-6">{answer}</dd></div>)}
        </dl>
      </Section>
    </div>
  );
}
