import Link from "next/link";

export default function MiniPaintAboutContent() {
  return (
    <>
      <p>miniPaint is a free, open-source image editor that runs in your browser. Use it to retouch photos, make illustrations, annotate screenshots and compose images on a canvas without installing a desktop editor.</p>
      <section>
        <h3 className="font-bold">Start editing</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Choose File → Open → Open File to import a local image, or start with a blank canvas using File → New.</li>
          <li>Choose a brush or shape from the toolbar. Adjust its color and size, then draw on the canvas.</li>
          <li>Use the Layers panel to arrange separate pieces of artwork and adjust their order. Keep an original image on a separate layer before retouching it.</li>
          <li>Explore the Image and Effects menus for adjustments, filters, crop and resize operations.</li>
          <li>Choose File → Export to export a finished image, or File → Save As to save an editable project.</li>
        </ol>
      </section>
      <section>
        <h3 className="font-bold">Image formats and layers</h3>
        <p className="mt-2">Save PNG when transparency is important, JPG for photos, WebP for web assets, or GIF for animations. Save JSON to retain the editable layers for another session; flattened image exports do not preserve the complete layer structure.</p>
      </section>
      <section>
        <h3 className="font-bold">Frequently asked questions</h3>
        <dl className="mt-2 space-y-3">
          <div><dt className="font-semibold">Do my local files get uploaded?</dt><dd>The editor processes local images and drawing operations in the browser. Opening an external URL can request that image from its host.</dd></div>
          <div><dt className="font-semibold">How do I keep work for later?</dt><dd>Quick Save and Quick Load use browser storage. Export a JSON project as a backup before clearing browser data or switching devices.</dd></div>
          <div><dt className="font-semibold">Can I use it on a phone?</dt><dd>The editor has touch controls and mobile menus. For detailed layer editing, a larger display may be easier to use.</dd></div>
        </dl>
      </section>
      <section>
        <h3 className="font-bold">Related image and drawing tools</h3>
        <ul className="mt-2 space-y-2">
          {[
            ["/tools/paint-canvas", "Paint & Annotate – mark up screenshots"],
            ["/tools/photo-filter-editor", "Photo Filter Editor – adjust and batch-process photos"],
            ["/tools/image-converter", "Image Converter – change image formats"],
            ["/tools/image-compressor-resizer", "Image Compressor & Resizer – optimize image files"],
            ["/tools", "Browse all Darma tools"],
          ].map(([href, label]) => <li key={href}><Link href={href} prefetch={false} className="text-[var(--color-primary-text-strong)] underline underline-offset-4">{label}</Link></li>)}
        </ul>
      </section>
    </>
  );
}
