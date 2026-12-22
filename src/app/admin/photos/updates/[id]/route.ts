import { openPhoto } from "@/lib/photo";

/** Opens only while a report about that update is waiting, and is logged. */
export async function GET(_request: Request, { params }: RouteContext<"/admin/photos/updates/[id]">) {
  return openPhoto((await params).id, "/admin", "update");
}
