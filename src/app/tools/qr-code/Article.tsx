export default function Article() {
  return (
    <div className="space-y-8 text-sm leading-7 text-[var(--color-text-secondary)]">
      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">What is a static QR code?</h3>
        <p>
          A QR code stores information in a square pattern a camera can read. A static QR stores your
          link or details directly. It needs no Darma redirect or account. A dynamic QR points to a redirect
          whose destination can be edited and may offer scan analytics. Darma generates static codes.
          If the destination changes after printing, generate a new QR and replace the old copies.
        </p>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Choose the right type</h3>
        <ul className="ml-5 list-disc space-y-2">
          <li><strong>Website or form.</strong> Paste the full link to your menu, portfolio or form.</li>
          <li><strong>WiFi access.</strong> Enter the network name, select the security type, and enter a password if the network uses one.</li>
          <li><strong>Contact card.</strong> Enter a name or organization and add any contact details you want people to save.</li>
          <li><strong>More QR types.</strong> Share a map location, a calendar event, an email draft, a phone number, SMS, or a plain-text note.</li>
        </ul>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Quiet zones, contrast, and export size</h3>
        <p>
          Reliable QR artwork needs clear separation from its surroundings. Keep at
          least four empty modules around the pattern, use a dark foreground on a
          light background, and avoid placing artwork over the finder squares. A
          transparent export can work, but its final page, sign, or package must
          preserve the contrast that the editor cannot verify in advance.
        </p>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Payload density and error correction</h3>
        <p>
          Long text, contact cards, and calendar events create denser patterns than
          short links. Shortening a URL often improves scanning more than increasing
          the image dimensions. Error correction levels Q and H can recover from more
          damage, but they also add modules, so the highest setting is not automatically
          the best choice for every code.
        </p>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Production workflow</h3>
        <ol className="ml-5 list-decimal space-y-2">
          <li>Choose a preset or enter the final destination details.</li>
          <li>Review contrast, quiet zone and any other warnings beside the preview.</li>
          <li>Scan the live preview and the final downloaded asset on a real phone.</li>
          <li>Use SVG for scalable artwork and print. Use PNG when you need a fixed-size image for a document, message or website.</li>
          <li>Save the project JSON when the code may need future edits.</li>
        </ol>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Developer and handoff exports</h3>
        <p>
          The production pack contains the PNG and SVG artwork, an editable Darma
          project file, semantic HTML, responsive CSS, a typed React component, and a
          Markdown audit report. These files keep the generated asset, implementation
          example, and review notes together during handoff.
        </p>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Privacy and sensitive payloads</h3>
        <p>
          Generation and project imports run locally in the browser. The resulting QR
          image is not private, however: anyone who can photograph or decode it can
          read the payload. Treat WiFi passwords, personal addresses, phone numbers,
          and calendar details as public once the code is distributed.
        </p>
      </section>

      <section>
        <h3 className="mb-3 text-xl font-bold text-[var(--color-text-primary)]">Start from the job the QR code must perform</h3>
        <p>
          Use-case presets cover menus, packaging, feedback forms, portfolios,
          support contacts, phone and SMS actions, guest WiFi, event check-in,
          locations, calendar events, and offline text. Pick the destination intent
          first, then replace the sample details with final production content:
          presets contain example details. Replace them with your own before downloading.
        </p>
      </section>
    </div>
  );
}
