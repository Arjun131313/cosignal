import { openPhoto } from "@/lib/photo";

/** For staff checking a listing or answering a report. open_showcase_picture() logs each opening. */
export async function GET(_request: Request, { params }: RouteContext<"/admin/photos/showcase/[id]">) {
  return openPhoto((await params).id, "/admin", "showcase");
}
