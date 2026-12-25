import type { Metadata } from "next";

import { ProjectEditor } from "@/features/explore-projects/ui/ProjectEditor";

export const metadata: Metadata = { title: "Edit project | Darma Admin", robots: { index: false, follow: false } };

export default async function EditExploreProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectEditor key={id} projectId={id} />;
}
