import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LEGAL, LEGAL_PUBLISHED, blanks, isLegalKey } from "@/lib/legal";
import { requireMember } from "@/lib/session";
import { LegalSections } from "@/components/legal-document";
import { Card, Notice, PageHeader, PageSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Legal drafts" };

async function Content({ params }: { params: PageProps<"/admin/legal/[doc]">["params"] }) {
  const { doc: key } = await params;
  await requireMember(`/admin/legal/${encodeURIComponent(key)}`);
  if (!isLegalKey(key)) notFound();
  const doc = LEGAL[key];
  const other = key === "privacy" ? "terms" : "privacy";
  return (
    <>
      <PageHeader
        title={doc.title}
        sub={
          <Link href={`/admin/legal/${other}`} className="underline">
            Read the {LEGAL[other].title.toLowerCase()}
          </Link>
        }
      />
      <div className="grid gap-5">
        {LEGAL_PUBLISHED ? (
          <Notice>This is published.</Notice>
        ) : (
          <Notice kind="warn" title="Draft: visitors cannot see this">
            No solicitor has read it. {blanks(doc).length} blanks, marked below, still need an answer.
          </Notice>
        )}
        <Card>
          <LegalSections doc={doc} />
        </Card>
      </div>
    </>
  );
}

export default function LegalDraftPage(props: PageProps<"/admin/legal/[doc]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content params={props.params} />
    </Suspense>
  );
}
