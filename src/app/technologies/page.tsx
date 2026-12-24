import type { Metadata } from "next";
import { PortalHero } from "@/components/portals";
import { getTechnologies, TECHNOLOGY_CATEGORIES, toTechnologyCard } from "@/features/technologies";
import { TechnologyExplorer } from "@/features/technologies/components/TechnologyExplorer";
import { absoluteUrl, DEFAULT_OG_IMAGE } from "@/features/tools/seo";

const title = "Technologies Explained: Uses, Limits and Examples | Darma";
const description = "Plain-language pages on languages, frameworks, databases, APIs and delivery tools: what each is for, when to avoid it, and code to start from.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/technologies" },
  openGraph: { images: [DEFAULT_OG_IMAGE], title, description, url: absoluteUrl("/technologies"), type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default function TechnologiesPage() {
  const technologies = getTechnologies();
  const categories = TECHNOLOGY_CATEGORIES.filter((category) => technologies.some((item) => item.category === category.id));
  const examples = technologies.flatMap((item) => item.examples);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", name: "Darma technologies", description, url: absoluteUrl("/technologies"), mainEntity: { "@type": "ItemList", numberOfItems: technologies.length, itemListElement: technologies.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, url: absoluteUrl(`/technologies/${item.slug}`) })) } },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Tech Atlas", item: absoluteUrl("/tech-atlas") }, { "@type": "ListItem", position: 2, name: "Technologies", item: absoluteUrl("/technologies") }] },
    ],
  };
  return (
    <div className="pb-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PortalHero
        variant="atlas"
        eyebrow="Darma Tech Atlas"
        badges={["Sources listed", "Limits included"]}
        title="Know what a technology is for before you commit to it."
        description="Each page explains the problem a technology solves, how it works, when to choose something else, and how to take the first steps."
        actions={[
          { href: "#technology-library", label: "Browse technologies", icon: "search", tone: "primary" },
          { href: "/comparisons", label: "Compare two options", icon: "compare", tone: "secondary" },
        ]}
        metrics={[
          { value: technologies.length, label: "technologies" },
          { value: categories.length, label: "categories" },
          { value: examples.length, label: "code examples" },
          { value: examples.filter((item) => item.check.status === "ran").length, label: "examples we ran" },
        ]}
      />
      <div className="pt-10"><TechnologyExplorer technologies={technologies.map(toTechnologyCard)} categories={categories} /></div>
    </div>
  );
}
