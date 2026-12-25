import type { Metadata } from "next";
import { Suspense } from "react";

import { ProjectManager } from "@/features/explore-projects/ui/ProjectManager";

export const metadata: Metadata = { title: "Explore projects | Darma Admin", robots: { index: false, follow: false } };

export default function ExploreProjectsPage() {
  return <Suspense fallback={null}><ProjectManager /></Suspense>;
}
