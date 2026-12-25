import type { Metadata } from "next";

import { ProjectEditor } from "@/features/explore-projects/ui/ProjectEditor";

export const metadata: Metadata = { title: "Add project | Darma Admin", robots: { index: false, follow: false } };

export default function AddExploreProjectPage() {
  return <ProjectEditor />;
}
