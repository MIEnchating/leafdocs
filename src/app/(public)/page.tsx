import { redirect } from "next/navigation";
import { documentTreeOrder } from "@/lib/document-tree";
import { getPublishedDocuments } from "@/lib/server/published-documents";

export default async function HomePage() {
  const [first] = documentTreeOrder(await getPublishedDocuments());
  if (first) redirect(`/docs/${first.document.slug}`);

  return <h1 className="py-20 text-center text-muted-foreground">暂无已发布文档</h1>;
}
