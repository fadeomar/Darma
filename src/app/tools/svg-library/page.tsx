import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools/registry";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata, buildToolJsonLd } from "@/features/tools/seo";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";
import SvgLibraryClient from "./SvgLibraryClient";
import catalog from "./catalog.json";
import tablerCatalog from "./catalog-tabler.json";
import bioiconsCatalog from "./catalog-bioicons.json";
import "./styles.css";

const entries = [...catalog, ...tablerCatalog, ...bioiconsCatalog];

export async function generateMetadata(): Promise<Metadata> {
  const tool = getToolRegistry().getById("svg-library");
  return tool ? buildToolMetadata(tool) : {};
}

export default function SvgLibraryPage() {
  const tool = getToolRegistry().getById("svg-library");
  if (!tool) notFound();

  return (
    <ToolPage tool={tool} maxWidth="full" eyebrow="SVG gallery" headerSize="compact"
      article={
        <ToolContentCard title="Using open SVG artwork">
          <div className="svg-library-guide">
            <section>
              <h3>How to use the library</h3>
              <ol>
                <li>Search for a subject, category, creator, or SVG technique.</li>
                <li>Open an element and inspect the preview, its source and the techniques used.</li>
                <li>Customize supported static SVG colors, copy the markup or download the original or customized asset. Keep the required license notice.</li>
              </ol>
            </section>
            <section>
              <h3>When is SVG useful?</h3>
              <ul>
                <li><strong>Build interfaces:</strong> find icons, loading states and illustrations for buttons, onboarding or empty states.</li>
                <li><strong>Design pages:</strong> use repeatable patterns, seasonal art or scalable vector illustrations.</li>
                <li><strong>Explain science:</strong> find illustrations for lessons, presentations, and research posters.</li>
                <li><strong>Learn SVG:</strong> inspect gradients, masks, paths and SMIL motion in real community code, and download source specifications for static data charts.</li>
              </ul>
            </section>
            <section>
              <h3>Licenses and attribution</h3>
              <p>Every item lists its creator, original source and license notice. MIT and BSD-3-Clause require retaining applicable license and copyright notices; CC BY 4.0 requires attribution and noting modifications. CC0 permits reuse subject to any rights outside copyright. Background and preview size do not modify the exported SVG. Color customization is included only in customized exports. No registration is required; favorites are stored on this device only.</p>
            </section>
          </div>
        </ToolContentCard>
      }>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }} />
      <SvgLibraryClient entries={entries} />
    </ToolPage>
  );
}
