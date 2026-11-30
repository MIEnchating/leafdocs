import { attachmentUrl, parseAttachmentUrl } from "@/lib/attachments";
import { isPublishedAttachment, serveAttachment } from "@/lib/server/attachments";
import { getSession } from "@/lib/server/auth";
import { HttpError, route } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  return route(async () => {
    const { id, name } = await params;
    const url = attachmentUrl(id, name);
    if (!parseAttachmentUrl(url) || (!await getSession() && !await isPublishedAttachment(url, process.env.APP_URL ?? request.url))) {
      throw new HttpError(404, "附件不存在或尚未发布。");
    }
    return serveAttachment(url, name, request.method === "HEAD");
  });
}

export const HEAD = GET;
