import Link from "next/link";
import { FileText } from "@/components/icons";

export default function NotFound() {
  return (
    <div className="status-page">
      <span className="article-icon"><FileText size={26} /></span>
      <h1>找不到这个页面</h1>
      <p>文档可能尚未发布，或链接已发生变化。</p>
      <Link className="button button-primary" href="/">回到文档首页</Link>
    </div>
  );
}
