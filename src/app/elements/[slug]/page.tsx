// src/app/elements/[slug]/page.tsx

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ElementPreviewShell from "@/components/element/ElementPreviewShell";
import { getDiscoveryRecommendations } from "@/features/discovery/server/getDiscoveryRecommendations";
import { toElementCoreEntity } from "@/features/elements/lib/elementCoreAdapter";
import {
  getPublicElementByIdDTO,
  getPublicElementBySlugDTO,
} from "@/server/services/element.service";
import {
  buildElementMetadata,
  buildNotFoundMetadata,
  getElementCanonicalPath,
} from "@/app/_helpers/elementPage";

// Both spellings have been published by different Explore content sources.
const historicalSlugs = new Map([
  ["animated-geometric-grid-background", "1741964588082"],
  ["animated-geometric-grid-with-color-transitions", "1741964588082"],
  ["animated-svg-gradient-text-fill", "1741980955190"],
  ["seamless-animated-gradient-text-fill-with-svg", "1741980955190"],
]);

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
    const id = historicalSlugs.get(slug);
    const renamed = id ? await getPublicElementByIdDTO(id) : null;
    if (!renamed) notFound();
    redirect(getElementCanonicalPath(renamed));
  }

  const recommendations = getDiscoveryRecommendations(toElementCoreEntity(element), {
    limit: 6,
    kinds: ["tool", "workflow", "project"],
  });

  return <ElementPreviewShell element={element} recommendations={recommendations} />;
}
