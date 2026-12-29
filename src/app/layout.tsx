import type { Metadata } from "next";
import "./globals.css";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
import AnalyticsRouteTracker from "@/components/analytics/AnalyticsRouteTracker";
import { Suspense } from "react";
import SiteHeader, { SiteHeaderFallback } from "@/components/navigation/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteFooterGate from "@/components/layout/SiteFooterGate";
import SiteFrame from "@/components/layout/SiteFrame";
import { absoluteUrl, getSiteUrl } from "@/features/tools/seo";

const googleVerification =
  process.env.GOOGLE_SITE_VERIFICATION?.trim() || "rEiVLI5Ko5lbIeRn63YUMdilwf543vpO02W96psPbfs";
const bingVerification = process.env.BING_SITE_VERIFICATION?.trim();

/** Runs before anything is painted, so a saved dark theme does not flash light. ThemeToggle writes the cookie. */
const APPLY_SAVED_THEME = `if(/(?:^|; )theme=dark(?:;|$)/.test(document.cookie))document.documentElement.setAttribute("data-mode","dark")`;

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: "Darma — open developer tools, learning paths, resources, and technology guides",
  description:
    "Darma is an open-source technology workspace with browser tools, cataloged developer resources, learning paths, career guides, software workflow references, and practical comparisons.",
  applicationName: "Darma",
  authors: [{ name: "Darma Maintainers", url: absoluteUrl("/about#maintainers") }],
  creator: "Darma open-source contributors",
  publisher: "Darma",
  category: "technology",
  keywords: [
    "developer tools",
    "web development resources",
    "technology learning paths",
    "developer roadmaps",
    "technology careers",
    "software development methodologies",
    "open source technology reference",
  ],
  openGraph: {
    type: "website",
    siteName: "Darma",
    title: "Darma — open tools and a connected technology atlas",
    description: "Use practical browser tools, follow structured learning paths, compare technology choices, and explore cataloged developer resources.",
    // No url here: every page without its own openGraph would claim to be the home page.
    images: [{ url: absoluteUrl("/opengraph-image"), width: 1200, height: 630, alt: "Darma open tools and technology atlas" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Darma — open tools and a connected technology atlas",
    description: "Practical developer tools, cataloged resources, learning paths, careers, workflows, and practical technology guides.",
    images: [absoluteUrl("/opengraph-image")],
  },
  verification: googleVerification ? { google: googleVerification } : undefined,
  other: bingVerification ? { "msvalidate.01": bingVerification } : undefined,
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

/**
 * Pages are built once and served from the cache, so crawlers and AI agents get them at once.
 * Reading cookies or headers in this file would make every page on the site render on every visit.
 * The interval covers changes that nothing else announces; publishing a project refreshes sooner.
 */
export const revalidate = 3600;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${absoluteUrl("/")}#organization`,
        name: "Darma",
        url: absoluteUrl("/"),
        logo: absoluteUrl("/favicon.ico"),
        description: "An open-source technology workspace and reference for practical digital work.",
        sameAs: ["https://github.com/fadeomar/Darma"],
      },
      {
        "@type": "WebSite",
        "@id": `${absoluteUrl("/")}#website`,
        url: absoluteUrl("/"),
        name: "Darma",
        alternateName: ["Darma Tech Atlas", "Darma Developer Tools"],
        publisher: { "@id": `${absoluteUrl("/")}#organization` },
        inLanguage: "en",
        potentialAction: {
          "@type": "SearchAction",
          target: `${absoluteUrl("/search")}?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    // The script below may change data-mode before React starts, so React must accept the difference.
    <html lang="en" data-mode="light" suppressHydrationWarning>
      <body className="antialiased">
        <script dangerouslySetInnerHTML={{ __html: APPLY_SAVED_THEME }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
        <SiteFrame
          header={<Suspense fallback={<SiteHeaderFallback />}><SiteHeader /></Suspense>}
          footer={<SiteFooterGate><SiteFooter /></SiteFooterGate>}
        >
          {children}
        </SiteFrame>
        <GoogleAnalytics />
        <Suspense fallback={null}><AnalyticsRouteTracker /></Suspense>
      </body>
    </html>
  );
}
