import { saveAttachment } from "@/lib/server/attachments";
import { authorize } from "@/lib/server/authorize";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return route(async () => {
    await authorize(request);
    return Response.json(await saveAttachment(request), { status: 201 });
  });
}
