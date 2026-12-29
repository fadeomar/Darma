import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";

const h2 = "text-2xl font-black tracking-[-0.02em] text-[var(--color-text-primary)]";
const h3 = "text-base font-bold text-[var(--color-text-primary)]";
const link = "font-semibold text-[var(--color-primary-text-strong)] underline underline-offset-4";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className={h2}>{title}</h2>
      {children}
    </section>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-[var(--color-border-default)]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-[var(--radius-sm)] py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] [&::-webkit-details-marker]:hidden">
        <h3 className={h3}>{title}</h3>
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
      </summary>
      <div className="space-y-3 pb-4">{children}</div>
    </details>
  );
}

const STORIES = [
  ["A form rejects your photo", "Choose “Fit an upload size limit”, pick the limit the form gives you, and download a file that fits."],
  ["Your web page loads slowly", "Choose the “Website image” size. It makes photos 1,600 px wide at most and saves them as WebP."],
  ["You need a video thumbnail", "Choose “YouTube thumbnail”. The edges are cut off to fit the shape, so nobody looks stretched."],
  ["You have a folder of event photos", "Add up to 20 at once, use the same settings for all of them, and download one ZIP file."],
];

export default function ImageCompressorArticle() {
  return (
    <article className="mx-auto max-w-4xl space-y-10 text-base leading-7 text-[var(--color-text-secondary)]">
      <Section title="Compressing and resizing are different">
        <p>
          <strong className="text-[var(--color-text-primary)]">Compressing</strong> makes the file lighter by storing the picture with less
          detail. The width and height stay the same. <strong className="text-[var(--color-text-primary)]">Resizing</strong> changes the
          width and height, so there are fewer pixels to store.
        </p>
        <p>
          If a photo is much larger than the place it will be shown, resize it first. It usually looks better than compressing
          it very hard.
        </p>
      </Section>

      <Section title="When to use it">
        <dl className="grid gap-5 sm:grid-cols-2">
          {STORIES.map(([title, text]) => (
            <div key={title}>
              <dt className={h3}>{title}</dt>
              <dd className="mt-1">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="JPG, PNG or WebP?">
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Image formats compared">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm leading-6">
            <thead>
              <tr className="border-b border-[var(--color-border-strong)] text-[var(--color-text-primary)]">
                <th scope="col" className="py-2 pr-4">Format</th>
                <th scope="col" className="py-2 pr-4">Good for</th>
                <th scope="col" className="py-2">Keep in mind</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["JPG", "Photos, email and upload forms", "No see-through areas. Loses a little detail each time you save."],
                ["PNG", "Logos, icons and screenshots", "Keeps every pixel and see-through areas. Photos become very large."],
                ["WebP", "Pictures on websites", "Small, and can be see-through. Some older apps and forms do not accept it."],
              ].map(([format, use, note]) => (
                <tr key={format} className="border-b border-[var(--color-border-subtle)]">
                  <th scope="row" className="py-2 pr-4 align-top text-[var(--color-text-primary)]">{format}</th>
                  <td className="py-2 pr-4 align-top">{use}</td>
                  <td className="py-2 align-top">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Your privacy">
        <p>
          Your browser does all the work on your device. The images are not sent to Darma or to anyone else, and they are not
          kept after you close the page. Like the rest of the site, this page counts visits, but it does not record your
          pictures or their file names.
        </p>
        <p>
          Photos often carry hidden details, such as the camera, the date and sometimes the place. New files made here do not
          include them. Your original file does not change, so it still has them. To remove them without compressing, use
          the <Link className={link} href="/tools/image-metadata-remover">Image Metadata Remover</Link>.
        </p>
      </Section>

      <Section title="Questions">
        <div className="border-t border-[var(--color-border-default)]">
          <Question title="How do I get an image under 500 KB?">
            <p>
              Choose “Fit an upload size limit”, then 500 KB. The tool keeps the quality as high as the limit allows. If that is
              not enough, it reduces the width and height, and tells you. You can turn that off.
            </p>
            <p>Some forms count 1 KB as 1,000 bytes and others as 1,024. We use 1,000, so the file passes both.</p>
          </Question>
          <Question title="Why did my image not get smaller?">
            <p>
              It was probably well compressed already. Saving it again can even make it bigger. When that happens we tell you, and
              you can keep your original. PNG files also hardly shrink unless they are changed to another format.
            </p>
          </Question>
          <Question title="How does working on many images go?">
            <p>
              Images are processed one after another with the same settings, and each keeps its own shape. If one does not work,
              the rest carry on and the list shows the reason. You can cancel and keep what is finished, then download one
              image, the ones you ticked, or all of them as a ZIP.
            </p>
          </Question>
          <Question title="Will my picture be stretched or cut?">
            <p>
              It is only stretched if you choose “Stretch it” yourself. Sizes with a fixed shape, such as an Instagram
              square, cut the edges off instead. You can choose which part to keep, and you see it before you start.
            </p>
          </Question>
          <Question title="What happens to see-through areas?">
            <p>PNG and WebP keep them. JPG cannot, so they are filled with white or a colour you choose. You are warned first.</p>
          </Question>
          <Question title="What are the limits?">
            <ul className="list-disc space-y-1 pl-6">
              <li>Up to 20 images at a time, 50 MB and 64 megapixels each. Phones with little memory may manage less.</li>
              <li>JPG, PNG and WebP only. HEIC photos from iPhones, GIF, AVIF and SVG are not supported.</li>
              <li>Animations become a still picture of the first frame.</li>
              <li>Some browsers cannot save WebP. The tool checks yours and offers JPG and PNG if so.</li>
              <li>Colours outside the normal screen range may look slightly different.</li>
            </ul>
          </Question>
        </div>
      </Section>
    </article>
  );
}
