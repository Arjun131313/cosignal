import { openPhoto } from "@/lib/photo";

/** For staff answering a report. open_project_picture() logs each opening. */
export async function GET(_request: Request, { params }: RouteContext<"/admin/photos/[id]">) {
  return openPhoto((await params).id, "/admin/reports");
}
