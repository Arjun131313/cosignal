import { openFile } from "@/lib/file-link";

export async function GET(request: Request, { params }: RouteContext<"/app/files/[id]">) {
  return openFile(request, (await params).id, "/app/introductions");
}
