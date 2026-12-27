import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getToolRegistry } from "@/features/tools/registry";
import { ToolPage } from "@/features/tools/layouts";
import { buildToolMetadata, buildToolJsonLd } from "@/features/tools/seo";
import ToolContentCard from "@/features/tools/ui/ToolContentCard";
import SvgLibraryClient from "./SvgLibraryClient";
import { buildFacets, filterEntries, PAGE_SIZE, type SvgIndex } from "./catalog";
import indexData from "./catalog/index.json";
import "./styles.css";

// The page carries only the first screen. The browser loads the full index after that.
const index = indexData as unknown as SvgIndex;
const firstPage = filterEntries(index.entries).slice(0, PAGE_SIZE);
const facets = buildFacets(index);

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
              <p>Every item lists its creator, original source and license notice. MIT, ISC, BSD-3-Clause and Apache-2.0 require retaining applicable license and copyright notices; CC BY requires attribution and noting modifications, and those items show a credit line to copy. CC0 permits reuse subject to any rights outside copyright. Background and preview size do not modify the exported SVG. Color customization is included only in customized exports. No registration is required; favorites are stored on this device only.</p>
            </section>
          </div>
        </ToolContentCard>
      }>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(buildToolJsonLd(tool)) }} />
      <SvgLibraryClient firstPage={firstPage} facets={facets} total={index.total} latestBatch={index.latestBatch} collections={index.collections} />
    </ToolPage>
  );
}
