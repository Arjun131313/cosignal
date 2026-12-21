import { openFile } from "@/lib/file-link";

export async function GET(request: Request, { params }: RouteContext<"/admin/files/[id]">) {
  return openFile(request, (await params).id, "/admin/listings");
}
