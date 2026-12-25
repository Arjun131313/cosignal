import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { PastProjectEventRow } from "@/lib/database.types";
import { formatDateTime } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { requireMember } from "@/lib/session";
import { TonePill } from "@/components/deal-ui";
import { PastProject } from "@/components/past-projects";
import { Button, Card, Notice, PageHeader, PageSkeleton, SectionTitle } from "@/components/ui";
import { deleteProjectDraftAction } from "../actions";
import { ProjectForm } from "../form";
import { ProjectPhotos } from "../photos";

export const metadata: Metadata = { title: "Past project" };

const EVENT: Record<PastProjectEventRow["kind"], string> = {
  added: "You added it to your profile",
  corrected: "You changed it. We kept the earlier figures",
  removed_by_staff: "Staff removed the wording and photos after a report",
};

async function Content({ params, searchParams }: PageProps<"/app/projects/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, ctx } = await requireMember(`/app/projects/${encodeURIComponent(id)}`);
  if (!isUuid(id)) notFound();
  const [{ data: p }, { data: pictures }, { data: events }] = await Promise.all([
    supabase.from("past_projects").select("*").eq("id", id).eq("operator_id", ctx.userId).maybeSingle(),
    supabase.from("past_project_pictures").select("id, caption, ready_at").eq("project_id", id).order("created_at"),
    supabase.from("past_project_events").select("id, kind, created_at").eq("project_id", id).order("id", { ascending: false }),
  ]);
  if (!p) notFound();
  const added = p.status === "added";
  const pounds = (n: number | null) => (n === null ? "" : n.toLocaleString("en-GB"));
  const form = (
    <ProjectForm
      projectId={p.id}
      added={added}
      wordingRemoved={Boolean(p.wording_removed_at)}
      saved={{
        title: p.title,
        strategy: p.strategy,
        propertyType: p.property_type,
        town: p.town,
        region: p.region,
        started: p.started_on.slice(0, 7),
        ended: p.ended_on.slice(0, 7),
        purchasePrice: pounds(p.purchase_price),
        worksCost: pounds(p.works_cost),
        otherCosts: pounds(p.other_costs),
        ending: p.ending,
        endValue: pounds(p.end_value),
        story: p.story,
        problems: p.problems,
      }}
    />
  );
  return (
    <>
      <PageHeader title={p.title} trail={[{ href: "/app/projects", label: "Past projects" }]} sub={added ? "On your profile, as self-reported. You can correct it but not delete it, unless you close your account. Investors cannot see it while listings are switched off." : "A draft. Only you can see it."} actions={<TonePill tone="neutral">{added ? "On your profile" : "Draft"}</TonePill>} />
      <div className="grid gap-5">
        {sp.saved && <Notice>{added ? "Saved. This is on your profile." : "Draft saved. Add photos below, then add it to your profile when you are ready."}</Notice>}
        {sp.error && <Notice kind="warn">That was not deleted. Only a draft can be deleted.</Notice>}
        {added ? (
          <Card>
            <PastProject
              headingLevel="h2"
              heading="What your profile says"
              p={{
                ...p,
                wording_removed: Boolean(p.wording_removed_at),
                corrected_at: events?.find((e) => e.kind === "corrected")?.created_at ?? null,
                // The photos have their own part of this page, just below.
                pictures: [],
              }}
            />
          </Card>
        ) : (
          <Card>{form}</Card>
        )}
        {!p.wording_removed_at && (
          <Card>
            <SectionTitle>Photos</SectionTitle>
            <ProjectPhotos projectId={p.id} pictures={pictures ?? []} />
          </Card>
        )}
        {added ? (
          <Card>
            <details className="fold">
              <summary>Correct something</summary>
              <div className="mt-5">{form}</div>
            </details>
          </Card>
        ) : (
          <form action={deleteProjectDraftAction}>
            <input type="hidden" name="projectId" value={p.id} />
            <Button type="submit" variant="danger" size="sm">
              Delete this draft
            </Button>
          </form>
        )}
        {Boolean(events?.length) && (
          <Card>
            <SectionTitle>History</SectionTitle>
            <ol className="grid gap-2 text-sm">
              {events!.map((e) => (
                <li key={e.id}>
                  <span className="font-semibold">{EVENT[e.kind]}</span> <span className="text-ink-600">{formatDateTime(e.created_at)}</span>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>
    </>
  );
}

export default function ProjectPage(props: PageProps<"/app/projects/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Content {...props} />
    </Suspense>
  );
}
