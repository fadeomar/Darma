export const DEFAULT_SITE_URL = "https://darma-lake.vercel.app";

export function getSiteUrl() {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL;

  try {
    return new URL(raw).origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/** Sharing image for pages without their own. Next.js drops the site-wide one as soon as a page sets `openGraph`. */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Darma: open technology tools and reference" };

/** Sharing details for a page that uses the site-wide image. The address always matches the page's canonical. */
export function buildPageSharing({ title, description, path }: { title: string; description: string; path: string }) {
  return {
    openGraph: { type: "website" as const, siteName: "Darma", title, description, url: absoluteUrl(path), images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image" as const, title, description, images: [DEFAULT_OG_IMAGE] },
  };
}

export function absoluteUrl(path = "/") {
  return new URL(path, `${getSiteUrl()}/`).toString();
}
