import type { Metadata } from "next";

/** Signing in is personal to each visit, so this page is never cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Darma administration sign in",
  robots: { index: false, follow: false, noarchive: true },
};

export default function LoginLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
