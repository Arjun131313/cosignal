import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireMember } from "@/lib/session";
import { Card, PageHeader, PageSkeleton } from "@/components/ui";
import { ProjectForm } from "../form";

export const metadata: Metadata = { title: "Add a past project" };

async function Content() {
  const { ctx } = await requireMember("/app/projects/new");
  if (!ctx.roles.includes("operator")) redirect("/app/projects");
  return (
    <Card>
      <ProjectForm />
    </Card>
  );
}

export default function NewProjectPage() {
  return (
    <>
      <PageHeader title="Add a past project" sub="A project you have finished, whether it went well or badly. You can add photos once it is saved." />
      <Suspense fallback={<PageSkeleton />}>
        <Content />
      </Suspense>
    </>
  );
}
