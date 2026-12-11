import { ProjectDetailClient } from "@/components/ProjectDetailClient";
import { pageMetadata } from "@/lib/page-metadata";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return {
    ...pageMetadata(
      "Build project · Hackshop",
      "Edit a saved Hackshop build draft with parts status, step checklist, notes, and an agent handoff.",
      "/projects/" + encodeURIComponent(id),
    ),
    robots: { index: false },
  };
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectDetailClient id={id} />;
}
