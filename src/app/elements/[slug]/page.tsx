// src/app/elements/[slug]/page.tsx

import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ElementPreviewShell from "@/components/element/ElementPreviewShell";
import { HISTORICAL_SLUGS } from "@/features/elements/config/historicalSlugs";
import { getDiscoveryRecommendations } from "@/features/discovery/server/getDiscoveryRecommendations";
import { toElementCoreEntity } from "@/features/elements/lib/elementCoreAdapter";
import { renderProjectDescription } from "@/features/elements/lib/projectDescription";
import {
  getPublicElementByIdDTO,
  getPublicElementBySlugDTO,
} from "@/server/services/element.service";
import {
  buildElementJsonLd,
  buildElementMetadata,
  buildNotFoundMetadata,
  getElementCanonicalPath,
} from "@/app/_helpers/elementPage";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const element = await getPublicElementBySlugDTO(slug);
  if (!element) return buildNotFoundMetadata();

  return buildElementMetadata(element);
}

export default async function ElementBySlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const element = await getPublicElementBySlugDTO(slug);
  if (!element) {
    const id = HISTORICAL_SLUGS.get(slug);
    const renamed = id ? await getPublicElementByIdDTO(id) : null;
    if (!renamed) notFound();
    permanentRedirect(getElementCanonicalPath(renamed));
  }

  const recommendations = await getDiscoveryRecommendations(toElementCoreEntity(element), {
    limit: 6,
    kinds: ["tool", "workflow", "project"],
  });

  const jsonLd = buildElementJsonLd(element);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <ElementPreviewShell element={element} descriptionHtml={renderProjectDescription(element.description)} recommendations={recommendations} />
    </>
  );
}
