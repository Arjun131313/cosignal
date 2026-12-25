import { openPhoto } from "@/lib/photo";

export async function GET(_request: Request, { params }: RouteContext<"/app/photos/showcase/[id]">) {
  return openPhoto((await params).id, "/app", "showcase");
}
