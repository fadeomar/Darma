import type { Metadata } from "next";
import { absoluteUrl, DEFAULT_OG_IMAGE } from "@/features/tools/seo";
import { CATEGORY_LABELS, type GameDefinition } from "../domain/game";
import { getGameSeoContent } from "./gameSeoContent";

export const GAMES_TITLE = "Browser Games | puzzle, arcade, and quick focus breaks | Darma";
export const GAMES_DESCRIPTION =
  "Open free browser games for puzzles, arcade play, strategy, and short focus breaks. No signup or download, progress stays on your device, and every game sits beside the wider Darma workspace.";

export function buildGamesDirectoryMetadata(): Metadata {
  const url = absoluteUrl("/games");
  return {
    title: GAMES_TITLE,
    description: GAMES_DESCRIPTION,
    alternates: { canonical: "/games" },
    openGraph: {
      title: GAMES_TITLE,
      description: GAMES_DESCRIPTION,
      url,
      type: "website",
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary",
      title: GAMES_TITLE,
      description: GAMES_DESCRIPTION,
    },
  };
}

export function buildGameMetadata(game: GameDefinition): Metadata {
  const url = absoluteUrl(game.href);
  const socialImage = getGameSeoContent(game.slug)?.socialImage;
  const image = socialImage && {
    url: absoluteUrl(socialImage.src),
    width: socialImage.width,
    height: socialImage.height,
    alt: socialImage.alt,
  };
  const keywords = Array.from(
    new Set([
      ...game.tags,
      ...game.categories.map((category) => CATEGORY_LABELS[category]),
      game.title,
      "browser game",
      "free online game",
    ]),
  );

  return {
    title: game.seoTitle,
    description: game.seoDescription,
    keywords,
    alternates: { canonical: game.href },
    openGraph: {
      title: game.seoTitle,
      description: game.seoDescription,
      url,
      type: "website",
      ...(image ? { siteName: "Darma" } : {}),
      images: [image ?? DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: game.seoTitle,
      description: game.seoDescription,
      ...(image ? { images: [{ url: image.url, alt: image.alt }] } : {}),
    },
  };
}

/**
 * Structured data for games that have their own search content. Every value comes
 * from the registry or the visible page: no ratings or reviews, because Darma
 * collects none.
 */
export function buildGameJsonLd(game: GameDefinition) {
  const content = getGameSeoContent(game.slug);
  if (!content) return null;
  const url = absoluteUrl(game.href);
  const organization = { "@id": `${absoluteUrl("/")}#organization` };

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["VideoGame", "WebApplication"],
        "@id": `${url}#game`,
        name: game.title,
        description: game.longDescription,
        url,
        image: absoluteUrl(content.socialImage.src),
        genre: game.categories
          .filter((category) => category !== "mobile-friendly" && category !== "quick-break")
          .map((category) => CATEGORY_LABELS[category]),
        gamePlatform: "Web browser",
        applicationCategory: "GameApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires JavaScript",
        ...(game.categories.includes("2-players") ? {} : { playMode: "https://schema.org/SinglePlayer" }),
        inLanguage: "en",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        ...(game.createdAt ? { datePublished: game.createdAt } : {}),
        dateModified: content.updatedAt,
        publisher: organization,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Games", item: absoluteUrl("/games") },
          { "@type": "ListItem", position: 2, name: game.title, item: url },
        ],
      },
    ],
  };
}
